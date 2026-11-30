import { Database } from 'sql.js';
import { v4 as uuidv4 } from 'uuid';
import { execute, queryAll, queryOne } from './db.js';
import { syncNotificationsForUser } from './notifications.js';

export interface AiResponsePayload {
  reply: string;
  classification: string;
  mode: 'live_gemini' | 'live_openai' | 'demo';
  actionTaken?: {
    type: string;
    entityId?: string;
    summary: string;
    link?: string;
  };
  approvalRequest?: any;
  groceryDraft?: {
    listName: string;
    items: Array<{ name: string; quantity: string; category: string; priority: string }>;
  };
  tripCreated?: any;
}

function parseRelativeDate(text: string): string | null {
  const lower = text.toLowerCase();
  const now = new Date();

  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const dmyMatch = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    return `${year}-${month}-${day}`;
  }

  const nthMatch = lower.match(/\bon\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (nthMatch) {
    const dayNum = parseInt(nthMatch[1], 10);
    if (dayNum >= 1 && dayNum <= 31) {
      const target = new Date(now.getFullYear(), now.getMonth(), dayNum);
      if (target < now) target.setMonth(target.getMonth() + 1);
      return target.toISOString().split('T')[0];
    }
  }

  if (lower.includes('tomorrow')) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }
  if (lower.includes('today')) {
    return now.toISOString().split('T')[0];
  }
  if (lower.includes('next week')) {
    const d = new Date(now);
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  }
  if (lower.includes('next month')) {
    const d = new Date(now);
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  }

  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  for (let i = 0; i < weekdays.length; i++) {
    if (lower.includes(weekdays[i])) {
      const d = new Date(now);
      const diff = (i - d.getDay() + 7) % 7 || 7;
      d.setDate(d.getDate() + (lower.includes('next') && diff < 7 ? diff + 7 : diff));
      return d.toISOString().split('T')[0];
    }
  }

  return null;
}

function extractAmount(text: string): number | null {
  const cleaned = text.replace(/,/g, '');
  const match = cleaned.match(/(?:₹|rs\.?|inr|\$|usd)?\s*(\d+(?:\.\d{1,2})?)/i);
  if (!match) return null;
  const val = parseFloat(match[1]);
  return isNaN(val) ? null : val;
}

function classifyIntent(text: string): string {
  const l = text.toLowerCase();
  if (l.includes('bill') || l.includes('electricity') || l.includes('water') || l.includes('internet') || l.includes('pay ')) return 'Bills';
  if (l.includes('subscription') || l.includes('netflix') || l.includes('spotify') || l.includes('cancel')) return 'Subscriptions';
  if (l.includes('renew') || l.includes('insurance') || l.includes('passport') || l.includes('licence') || l.includes('license') || l.includes('expir')) return 'Renewals';
  if (l.includes('form') || l.includes('document') || l.includes('kyc') || l.includes('application')) return 'Forms';
  if (l.includes('book') || l.includes('hotel') || l.includes('restaurant') || l.includes('reservation') || l.includes('appointment')) return 'Bookings';
  if (l.includes('trip') || l.includes('travel') || l.includes('itinerary') || l.includes('bangalore') || l.includes('vacation')) return 'Travel';
  if (l.includes('grocery') || l.includes('groceries') || l.includes('shopping list') || l.includes('vegetables') || l.includes('milk')) return 'Groceries';
  return 'General';
}

function logActivity(db: Database, userId: string, action: string, entityType: string, entityId: string, details: string) {
  execute(
    db,
    `INSERT INTO activity_logs (id, user_id, action, entity_type, entity_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [uuidv4(), userId, action, entityType, entityId, details, new Date().toISOString()]
  );
}

export async function processAiMessage(
  db: Database,
  userId: string,
  conversationId: string,
  userMessage: string
): Promise<AiResponsePayload> {
  const user = queryOne<any>(db, 'SELECT * FROM users WHERE id = ?', [userId]);
  const conv = queryOne<any>(db, 'SELECT * FROM conversations WHERE id = ?', [conversationId]);
  const currency = user?.currency || 'INR';
  const nowIso = new Date().toISOString();

  // Check if live Gemini or OpenAI key is configured
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  let mode: AiResponsePayload['mode'] = 'demo';
  if (geminiKey) mode = 'live_gemini';
  else if (openaiKey) mode = 'live_openai';

  // 1. Check pending multi-turn intent first
  if (conv?.pending_intent) {
    try {
      const pending = JSON.parse(conv.pending_intent);

      if (pending.type === 'awaiting_bill_amount') {
        const amount = extractAmount(userMessage);
        if (amount !== null && amount > 0) {
          const billId = uuidv4();
          const dueDate = pending.dueDate || new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
          execute(
            db,
            `INSERT INTO bills (id, user_id, name, provider, amount, due_date, category, status, reminder_days, is_demo, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'upcoming', ?, 0, ?, ?)`,
            [billId, userId, pending.name, pending.provider || pending.name, amount, dueDate, pending.category || 'Other', user?.reminder_days_default || 3, nowIso, nowIso]
          );
          const taskId = uuidv4();
          execute(
            db,
            `INSERT INTO tasks (id, user_id, title, description, due_date, priority, category, status, is_demo, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 'high', 'Bills', 'todo', 0, ?, ?)`,
            [taskId, userId, `Pay ${pending.name} (${currency} ${amount.toLocaleString()})`, `Reminder created via AI Assistant.`, dueDate, nowIso, nowIso]
          );
          execute(db, `UPDATE conversations SET pending_intent = '', updated_at = ? WHERE id = ?`, [nowIso, conversationId]);
          logActivity(db, userId, 'ai_created_bill', 'bill', billId, `Created bill ${pending.name} for ${currency} ${amount} due ${dueDate}`);
          syncNotificationsForUser(db, userId);

          return {
            reply: `Done! I've added **${pending.name}** for **${currency} ${amount.toLocaleString()}** due on **${dueDate}**, and scheduled a reminder task for you.`,
            classification: 'Bills',
            mode,
            actionTaken: {
              type: 'bill_created',
              entityId: billId,
              summary: `${pending.name} • ${currency} ${amount.toLocaleString()} • Due ${dueDate}`,
              link: '/bills',
            },
          };
        } else {
          return {
            reply: `Could you share the numeric bill amount (for example, \`1299\`) so I can save your **${pending.name}** reminder?`,
            classification: 'Bills',
            mode,
          };
        }
      }

      if (pending.type === 'awaiting_renewal_date') {
        const parsedDate = parseRelativeDate(userMessage);
        if (parsedDate) {
          const renewalId = uuidv4();
          const deadline = new Date(new Date(parsedDate).getTime() - 2 * 86400000).toISOString().split('T')[0];
          execute(
            db,
            `INSERT INTO renewals (id, user_id, document_name, category, provider, expiry_date, renewal_deadline, reminder_intervals, status, notes, is_demo, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, '[30,7,1]', 'active', 'Added via AI Assistant', 0, ?, ?)`,
            [renewalId, userId, pending.documentName, pending.category || 'Insurance', pending.provider || '', parsedDate, deadline, nowIso, nowIso]
          );
          execute(
            db,
            `INSERT INTO tasks (id, user_id, title, description, due_date, priority, category, status, is_demo, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 'high', 'Renewals', 'todo', 0, ?, ?)`,
            [uuidv4(), userId, `Renew ${pending.documentName}`, `Expiry date: ${parsedDate}. Reminders set for 30, 7, and 1 day prior.`, deadline, nowIso, nowIso]
          );
          execute(db, `UPDATE conversations SET pending_intent = '', updated_at = ? WHERE id = ?`, [nowIso, conversationId]);
          logActivity(db, userId, 'ai_created_renewal', 'renewal', renewalId, `Created renewal ${pending.documentName} expiring ${parsedDate}`);
          syncNotificationsForUser(db, userId);

          return {
            reply: `Saved! I've created a renewal tracker for **${pending.documentName}** expiring on **${parsedDate}** (deadline **${deadline}**) with automatic reminders at 30, 7, and 1 day before expiry.`,
            classification: 'Renewals',
            mode,
            actionTaken: {
              type: 'renewal_created',
              entityId: renewalId,
              summary: `${pending.documentName} • Expires ${parsedDate}`,
              link: '/renewals',
            },
          };
        } else {
          return {
            reply: `Please provide a renewal or expiry date (for example \`2027-01-15\` or \`15/01/2027\` or \`next month\`) so I can schedule your **${pending.documentName}** reminders.`,
            classification: 'Renewals',
            mode,
          };
        }
      }
    } catch {
      execute(db, `UPDATE conversations SET pending_intent = '' WHERE id = ?`, [conversationId]);
    }
  }

  const lower = userMessage.toLowerCase();
  const classification = classifyIntent(userMessage);

  // 2. Sensitive actions ALWAYS trigger Human Approval Requests (never execute directly!)
  const isReminderRequest = lower.includes('remind me') || lower.startsWith('remind ');
  if (
    !isReminderRequest &&
    (lower.includes('cancel ') ||
      lower.includes('pay my ') ||
      lower.includes('make payment') ||
      lower.includes('submit ') ||
      lower.includes('book a hotel') ||
      lower.includes('book hotel') ||
      lower.includes('order groceries'))
  ) {
    let actionType = 'general_sensitive';
    let title = 'Confirm Sensitive Action';
    let description = userMessage;
    let estimatedAmount = 0;
    let reason = 'This action involves a financial commitment, cancellation, booking, or form submission.';
    let payload: Record<string, any> = { sourceMessage: userMessage };

    if (lower.includes('cancel')) {
      actionType = 'cancel_subscription';
      const subs = queryAll<any>(db, `SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active'`, [userId]);
      const matched = subs.find((s) => lower.includes(s.service_name.toLowerCase().split(' ')[0]));
      title = matched ? `Cancel ${matched.service_name} Subscription` : 'Cancel Subscription Request';
      description = matched
        ? `Archive/cancel ${matched.service_name} (${currency} ${matched.amount}/${matched.billing_frequency}).`
        : 'Confirm subscription cancellation request.';
      estimatedAmount = matched ? matched.amount : 0;
      reason = 'Subscription cancellations are irreversible and require your explicit approval.';
      payload = { subscriptionId: matched?.id || null, serviceName: matched?.service_name || 'Subscription' };
    } else if (lower.includes('pay')) {
      actionType = 'bill_payment';
      const bills = queryAll<any>(db, `SELECT * FROM bills WHERE user_id = ? AND status != 'paid'`, [userId]);
      const matched = bills.find((b) => lower.includes(b.category.toLowerCase()) || lower.includes(b.provider.toLowerCase()));
      title = matched ? `Record Payment: ${matched.name}` : 'Record Bill Payment';
      description = matched
        ? `Mark ${matched.name} (${matched.provider}) for ${currency} ${matched.amount.toLocaleString()} as paid.`
        : `Confirm manual payment recording for: "${userMessage}"`;
      estimatedAmount = matched ? matched.amount : extractAmount(userMessage) || 0;
      reason = 'Financial actions require explicit user approval before recording or executing.';
      payload = { billId: matched?.id || null, amount: estimatedAmount, provider: matched?.provider || 'Manual' };
    } else if (lower.includes('book')) {
      actionType = 'confirm_booking';
      title = 'Confirm Hotel / Travel Booking';
      description = `Create and confirm booking from request: "${userMessage}"`;
      estimatedAmount = extractAmount(userMessage) || 4500;
      reason = 'Bookings and reservations require explicit user approval before confirmation.';
      payload = { name: 'Hotel Booking', category: 'Hotel', estimatedAmount };
    } else if (lower.includes('submit')) {
      actionType = 'submit_form';
      title = 'Submit Application Form';
      description = `Finalize and mark form submission as submitted: "${userMessage}"`;
      reason = 'Submitting official forms requires your final review and explicit approval.';
      payload = { formTitle: userMessage };
    } else if (lower.includes('order groceries')) {
      actionType = 'grocery_order';
      title = 'Approve Grocery Order';
      description = 'LifePilot AI does not place external grocery orders automatically. Approve to mark your active list as ready/purchased.';
      reason = 'Purchasing groceries involves spending money and requires explicit approval.';
    }

    const approvalId = uuidv4();
    execute(
      db,
      `INSERT INTO approval_requests (id, user_id, action_type, title, description, estimated_amount, reason, payload, status, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?)`,
      [approvalId, userId, actionType, title, description, estimatedAmount, reason, JSON.stringify(payload), nowIso]
    );
    const approval = queryOne<any>(db, 'SELECT * FROM approval_requests WHERE id = ?', [approvalId]);
    logActivity(db, userId, 'approval_requested', 'approval_request', approvalId, title);
    syncNotificationsForUser(db, userId);

    return {
      reply: `I've prepared an **Approval Request** for this action. Because it involves a sensitive or financial step, I will not proceed until you explicitly **Approve** it below.`,
      classification,
      mode,
      approvalRequest: approval,
    };
  }

  // 3. Query upcoming subscriptions
  if (classification === 'Subscriptions' && (lower.includes('find') || lower.includes('upcoming') || lower.includes('check') || lower.includes('show') || lower.includes('list'))) {
    const subs = queryAll<any>(
      db,
      `SELECT * FROM subscriptions WHERE user_id = ? AND status = 'active' ORDER BY next_billing_date ASC`,
      [userId]
    );
    if (subs.length === 0) {
      return {
        reply: `You currently have no active subscriptions recorded. You can add one in **Subscriptions** or tell me a service name, amount, and billing date.`,
        classification: 'Subscriptions',
        mode,
      };
    }
    const monthlyTotal = subs.reduce((acc, s) => acc + (s.billing_frequency === 'yearly' ? s.amount / 12 : s.amount), 0);
    const lines = subs
      .slice(0, 5)
      .map((s) => `• **${s.service_name}** — ${currency} ${s.amount.toLocaleString()} (${s.billing_frequency}) • Next billing: \`${s.next_billing_date}\``)
      .join('\n');

    return {
      reply: `Here are your **${subs.length} active subscriptions** (estimated monthly total: **${currency} ${Math.round(monthlyTotal).toLocaleString()}**):\n\n${lines}`,
      classification: 'Subscriptions',
      mode,
      actionTaken: {
        type: 'subscriptions_listed',
        summary: `${subs.length} active subscriptions found`,
        link: '/subscriptions',
      },
    };
  }

  // 4. Organize upcoming bills / check renewals
  if (classification === 'Bills' && (lower.includes('organize') || lower.includes('upcoming') || lower.includes('check') || lower.includes('list'))) {
    const bills = queryAll<any>(
      db,
      `SELECT * FROM bills WHERE user_id = ? AND status != 'paid' ORDER BY due_date ASC`,
      [userId]
    );
    if (bills.length === 0) {
      return {
        reply: `You're all caught up! There are no unpaid bills right now.`,
        classification: 'Bills',
        mode,
      };
    }
    const total = bills.reduce((sum, b) => sum + b.amount, 0);
    const lines = bills
      .map((b) => `• **${b.name}** (${b.provider}) — **${currency} ${b.amount.toLocaleString()}** • Due \`${b.due_date}\` (${b.status.replace('_', ' ')})`)
      .join('\n');
    return {
      reply: `You have **${bills.length} upcoming bills** totaling **${currency} ${total.toLocaleString()}**:\n\n${lines}\n\nWould you like me to create a payment approval request for the next due bill?`,
      classification: 'Bills',
      mode,
      actionTaken: {
        type: 'bills_summary',
        summary: `${bills.length} unpaid bills • ${currency} ${total.toLocaleString()}`,
        link: '/bills',
      },
    };
  }

  // 5. Create bill reminder (with slot filling for missing amount!)
  if (classification === 'Bills' && (lower.includes('remind') || lower.includes('add') || lower.includes('bill'))) {
    let category = 'Other';
    let name = 'Utility Bill';
    if (lower.includes('electricity')) { category = 'Electricity'; name = 'Electricity Bill'; }
    else if (lower.includes('internet') || lower.includes('broadband') || lower.includes('wifi')) { category = 'Internet'; name = 'Internet Bill'; }
    else if (lower.includes('water')) { category = 'Water'; name = 'Water Bill'; }
    else if (lower.includes('mobile') || lower.includes('phone')) { category = 'Mobile'; name = 'Mobile Bill'; }
    else if (lower.includes('rent')) { category = 'Rent'; name = 'House Rent'; }
    else if (lower.includes('credit card')) { category = 'Credit card'; name = 'Credit Card Bill'; }

    const dueDate = parseRelativeDate(userMessage) || new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
    const amount = extractAmount(userMessage);

    if (amount === null) {
      execute(
        db,
        `UPDATE conversations SET pending_intent = ?, updated_at = ? WHERE id = ?`,
        [JSON.stringify({ type: 'awaiting_bill_amount', name, category, dueDate }), nowIso, conversationId]
      );
      return {
        reply: `I can help with that! I've noted **${name}** for **${dueDate}**. What is the bill amount?`,
        classification: 'Bills',
        mode,
      };
    }

    const billId = uuidv4();
    execute(
      db,
      `INSERT INTO bills (id, user_id, name, provider, amount, due_date, category, status, reminder_days, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'upcoming', ?, 0, ?, ?)`,
      [billId, userId, name, name, amount, dueDate, category, user?.reminder_days_default || 3, nowIso, nowIso]
    );
    execute(
      db,
      `INSERT INTO tasks (id, user_id, title, description, due_date, priority, category, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'high', 'Bills', 'todo', 0, ?, ?)`,
      [uuidv4(), userId, `Pay ${name} (${currency} ${amount.toLocaleString()})`, `Created from AI Assistant`, dueDate, nowIso, nowIso]
    );
    logActivity(db, userId, 'ai_created_bill', 'bill', billId, `Created ${name} (${currency} ${amount})`);
    syncNotificationsForUser(db, userId);

    return {
      reply: `Done! I've saved **${name}** for **${currency} ${amount.toLocaleString()}** due on **${dueDate}**, and added a reminder task.`,
      classification: 'Bills',
      mode,
      actionTaken: {
        type: 'bill_created',
        entityId: billId,
        summary: `${name} • ${currency} ${amount.toLocaleString()} • Due ${dueDate}`,
        link: '/bills',
      },
    };
  }

  // 6. Renewals (check or create with slot filling)
  if (classification === 'Renewals') {
    if (lower.includes('check') || lower.includes('upcoming') || lower.includes('show') || lower.includes('find')) {
      const renewals = queryAll<any>(db, `SELECT * FROM renewals WHERE user_id = ? ORDER BY expiry_date ASC`, [userId]);
      if (renewals.length === 0) {
        return {
          reply: `You don't have any renewals tracked yet. Tell me a document name and expiry date (e.g., "Remind me to renew my vehicle insurance on 15/01/2027") and I'll set it up.`,
          classification: 'Renewals',
          mode,
        };
      }
      const lines = renewals.map((r) => `• **${r.document_name}** (${r.category}) — Expires \`${r.expiry_date}\``).join('\n');
      return {
        reply: `Here are your tracked renewals:\n\n${lines}`,
        classification: 'Renewals',
        mode,
        actionTaken: { type: 'renewals_listed', summary: `${renewals.length} renewals tracked`, link: '/renewals' },
      };
    }

    let documentName = 'Important Document Renewal';
    let category = 'Other';
    if (lower.includes('vehicle insurance') || lower.includes('car insurance')) {
      documentName = 'Vehicle Insurance';
      category = 'Vehicle insurance';
    } else if (lower.includes('passport')) {
      documentName = 'Passport';
      category = 'Passport';
    } else if (lower.includes('driving') || lower.includes('licence') || lower.includes('license')) {
      documentName = 'Driving Licence';
      category = 'Driving licence';
    } else if (lower.includes('domain')) {
      documentName = 'Domain Name';
      category = 'Domain names';
    }

    const parsedDate = parseRelativeDate(userMessage);
    if (!parsedDate) {
      execute(
        db,
        `UPDATE conversations SET pending_intent = ?, updated_at = ? WHERE id = ?`,
        [JSON.stringify({ type: 'awaiting_renewal_date', documentName, category }), nowIso, conversationId]
      );
      return {
        reply: `I'll set up a renewal tracker for **${documentName}**. What is the exact expiry or renewal date?`,
        classification: 'Renewals',
        mode,
      };
    }

    const renewalId = uuidv4();
    const deadline = new Date(new Date(parsedDate).getTime() - 2 * 86400000).toISOString().split('T')[0];
    execute(
      db,
      `INSERT INTO renewals (id, user_id, document_name, category, provider, expiry_date, renewal_deadline, reminder_intervals, status, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, '', ?, ?, '[30,7,1]', 'active', 'Added via AI Assistant', 0, ?, ?)`,
      [renewalId, userId, documentName, category, parsedDate, deadline, nowIso, nowIso]
    );
    logActivity(db, userId, 'ai_created_renewal', 'renewal', renewalId, `Created renewal ${documentName}`);
    syncNotificationsForUser(db, userId);

    return {
      reply: `I've created a renewal record for **${documentName}** expiring on **${parsedDate}** with automatic reminders at 30, 7, and 1 day before expiry.`,
      classification: 'Renewals',
      mode,
      actionTaken: {
        type: 'renewal_created',
        entityId: renewalId,
        summary: `${documentName} • Expires ${parsedDate}`,
        link: '/renewals',
      },
    };
  }

  // 7. Travel Planning
  if (classification === 'Travel') {
    const destMatch = userMessage.match(/\bto\s+([A-Z][a-zA-Z\s]{2,25}?)(?:\s+for|\s+on|\s+next|\.|,|$)/i);
    const destination = destMatch ? destMatch[1].trim() : 'Bangalore';
    const daysMatch = userMessage.match(/(\d+)[\s-]*day/i);
    const days = daysMatch ? Math.min(Math.max(parseInt(daysMatch[1], 10), 1), 7) : 3;

    const startDate = parseRelativeDate(userMessage) || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    const endDate = new Date(new Date(startDate).getTime() + (days - 1) * 86400000).toISOString().split('T')[0];
    const estCost = days * 6500;

    const itinerary = Array.from({ length: days }, (_, idx) => ({
      day: idx + 1,
      title: idx === 0 ? `Arrival & Explore ${destination}` : idx === days - 1 ? `Morning Highlights & Departure` : `Local Culture, Food & Sightseeing`,
      activities:
        idx === 0
          ? [`Check-in at hotel (Est. ${currency} 4,000/night — not booked)`, `Local cafe & neighborhood walk`, `Dinner at top-rated spot`]
          : idx === days - 1
          ? [`Breakfast & souvenir shopping`, `Check-out & airport/station transfer`]
          : [`Morning landmark visit`, `Lunch at local favorite`, `Afternoon museum or park visit`],
    }));

    const checklist = [
      { item: 'Carry government ID', done: false },
      { item: 'Confirm accommodation (not yet booked)', done: false },
      { item: 'Pack essentials & chargers', done: false },
    ];

    const tripId = uuidv4();
    execute(
      db,
      `INSERT INTO trips (id, user_id, title, destination, start_date, end_date, budget, estimated_cost, travelers, preferences, itinerary, hotel_details, transport_details, checklist, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 2, 'Balanced sightseeing & local dining', ?, ?, ?, ?, 'planning', 0, ?, ?)`,
      [
        tripId,
        userId,
        `${days}-Day ${destination} Trip`,
        destination,
        startDate,
        endDate,
        estCost + 3500,
        estCost,
        JSON.stringify(itinerary),
        `Suggested boutique hotel (Est. ${currency} 4,000/night — not booked)`,
        `Estimated local & intercity transport (Est. ${currency} 4,500 — not booked)`,
        JSON.stringify(checklist),
        nowIso,
        nowIso,
      ]
    );
    const trip = queryOne<any>(db, 'SELECT * FROM trips WHERE id = ?', [tripId]);
    logActivity(db, userId, 'ai_created_trip', 'trip', tripId, `Planned ${days}-day trip to ${destination}`);

    return {
      reply: `I've drafted a **${days}-day itinerary for ${destination}** (${startDate} to ${endDate}) and saved it to your **Travel Planner**.\n\n• **Estimated total cost:** ~${currency} ${estCost.toLocaleString()} *(estimate only — no hotels or transport have been booked)*\n• **Days planned:** ${days} days with activities and a travel checklist.`,
      classification: 'Travel',
      mode,
      tripCreated: trip,
      actionTaken: {
        type: 'trip_created',
        entityId: tripId,
        summary: `${days}-Day ${destination} Trip • Est. ${currency} ${estCost.toLocaleString()}`,
        link: '/travel',
      },
    };
  }

  // 8. Grocery List Suggestion (review & edit before saving!)
  if (classification === 'Groceries') {
    const items = [
      { name: 'Bananas', quantity: '1 dozen', category: 'Fruits', priority: 'medium' },
      { name: 'Tomatoes', quantity: '1 kg', category: 'Vegetables', priority: 'high' },
      { name: 'Onions', quantity: '1.5 kg', category: 'Vegetables', priority: 'medium' },
      { name: 'Spinach', quantity: '2 bunches', category: 'Vegetables', priority: 'medium' },
      { name: 'Milk', quantity: '2 litres', category: 'Dairy', priority: 'high' },
      { name: 'Paneer / Tofu', quantity: '400g', category: 'Dairy', priority: 'medium' },
      { name: 'Coffee / Tea', quantity: '250g', category: 'Beverages', priority: 'high' },
      { name: 'Mixed Nuts', quantity: '250g', category: 'Snacks', priority: 'low' },
      { name: 'Dishwash Liquid', quantity: '1 bottle', category: 'Household', priority: 'medium' },
    ];

    return {
      reply: `Here is a suggested **Weekly Grocery List** tailored for everyday essentials. You can **review, edit, or remove items** below before saving it to your Grocery Manager.`,
      classification: 'Groceries',
      mode,
      groceryDraft: {
        listName: 'AI Suggested Weekly List',
        items,
      },
    };
  }

  // 9. General Task Creation
  const dueDate = parseRelativeDate(userMessage);
  const taskId = uuidv4();
  const cleanTitle = userMessage.replace(/^(remind me to|add task|create task|please)\s+/i, '').trim();
  const title = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);

  execute(
    db,
    `INSERT INTO tasks (id, user_id, title, description, due_date, priority, category, status, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'medium', ?, 'todo', 0, ?, ?)`,
    [taskId, userId, title.slice(0, 120), `Created via LifePilot AI Assistant`, dueDate, classification, nowIso, nowIso]
  );
  logActivity(db, userId, 'ai_created_task', 'task', taskId, `Created task: ${title}`);
  syncNotificationsForUser(db, userId);

  return {
    reply: `I've added **"${title.slice(0, 120)}"** to your **${classification}** tasks${dueDate ? ` with a due date of **${dueDate}**` : ''}.`,
    classification,
    mode,
    actionTaken: {
      type: 'task_created',
      entityId: taskId,
      summary: `${title.slice(0, 60)}${dueDate ? ` • Due ${dueDate}` : ''}`,
      link: '/tasks',
    },
  };
}
