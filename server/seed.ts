import { Database } from 'sql.js';
import { v4 as uuidv4 } from 'uuid';
import { execute, queryOne } from './db.js';
import { syncNotificationsForUser } from './notifications.js';

function addDays(base: Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function addDaysTime(base: Date, days: number, timeStr = '10:00'): string {
  return `${addDays(base, days)}T${timeStr}`;
}

export const DEFAULT_USER_ID = 'user-default';

export function ensureDefaultUser(db: Database): any {
  let user = queryOne<any>(db, 'SELECT * FROM users WHERE id = ?', [DEFAULT_USER_ID]);
  if (!user) {
    const now = new Date().toISOString();
    execute(
      db,
      `INSERT INTO users (id, name, email, timezone, currency, date_format, reminder_days_default, onboarding_completed, created_at, updated_at)
       VALUES (?, 'Aarav', 'aarav@lifepilot.local', 'Asia/Kolkata', 'INR', 'DD/MM/YYYY', 3, 0, ?, ?)`,
      [DEFAULT_USER_ID, now, now]
    );
    user = queryOne<any>(db, 'SELECT * FROM users WHERE id = ?', [DEFAULT_USER_ID]);
  }
  return user;
}

export function seedDemoData(db: Database, userId: string = DEFAULT_USER_ID): void {
  const existingDemo = queryOne<{ count: number }>(
    db,
    'SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND is_demo = 1',
    [userId]
  );
  if (existingDemo && existingDemo.count > 0) return;

  const now = new Date();
  const nowIso = now.toISOString();

  // 1. Tasks (mix of statuses & recent completions for the Weekly Activity chart)
  const tasks = [
    {
      title: 'Pay BESCOM Electricity Bill',
      description: 'Monthly home electricity bill before late fee applies.',
      due_date: addDays(now, 2),
      priority: 'high',
      category: 'Bills',
      status: 'todo',
      completed_at: null,
    },
    {
      title: 'Review Car Insurance Renewal Quote',
      description: 'Compare comprehensive policy quotes before expiry.',
      due_date: addDays(now, 5),
      priority: 'high',
      category: 'Renewals',
      status: 'in_progress',
      completed_at: null,
    },
    {
      title: 'Approve Weekly Grocery List',
      description: 'Review suggested items for 2 people.',
      due_date: addDays(now, 0),
      priority: 'medium',
      category: 'Groceries',
      status: 'waiting_approval',
      completed_at: null,
    },
    {
      title: 'Upload PAN & Address Proof for Bank KYC',
      description: 'Needed for annual account KYC update.',
      due_date: addDays(now, 4),
      priority: 'medium',
      category: 'Forms',
      status: 'todo',
      completed_at: null,
    },
    {
      title: 'Book Airport Cab for Bangalore Trip',
      description: 'Early morning pickup at 6:00 AM.',
      due_date: addDays(now, 9),
      priority: 'low',
      category: 'Travel',
      status: 'todo',
      completed_at: null,
    },
    {
      title: 'Paid ACT Fibernet Broadband Bill',
      description: 'Monthly fiber internet bill cleared.',
      due_date: addDays(now, -2),
      priority: 'medium',
      category: 'Bills',
      status: 'completed',
      completed_at: addDaysTime(now, -2, '14:20:00Z'),
    },
    {
      title: 'Confirmed Dentist Checkup Appointment',
      description: 'Scheduled 6-month routine checkup.',
      due_date: addDays(now, -1),
      priority: 'low',
      category: 'Bookings',
      status: 'completed',
      completed_at: addDaysTime(now, -1, '11:10:00Z'),
    },
    {
      title: 'Organized Passport Scan in Documents',
      description: 'Uploaded front and back pages.',
      due_date: addDays(now, -3),
      priority: 'medium',
      category: 'Forms',
      status: 'completed',
      completed_at: addDaysTime(now, -3, '16:45:00Z'),
    },
  ];

  for (const t of tasks) {
    execute(
      db,
      `INSERT INTO tasks (id, user_id, title, description, due_date, priority, category, status, completed_at, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [uuidv4(), userId, t.title, t.description, t.due_date, t.priority, t.category, t.status, t.completed_at, nowIso, nowIso]
    );
  }

  // 2. Bills
  const bill1Id = uuidv4();
  const bill2Id = uuidv4();
  const bill3Id = uuidv4();
  const bill4Id = uuidv4();

  const bills = [
    { id: bill1Id, name: 'Electricity Bill (Home)', provider: 'BESCOM', amount: 2450, due_date: addDays(now, 2), category: 'Electricity', status: 'due_soon', reminder_days: 3 },
    { id: bill2Id, name: 'Apartment Maintenance & Water', provider: 'Greenwoods RWA', amount: 3200, due_date: addDays(now, 6), category: 'Water', status: 'upcoming', reminder_days: 3 },
    { id: bill3Id, name: 'HDFC Regalia Credit Card', provider: 'HDFC Bank', amount: 14850, due_date: addDays(now, 11), category: 'Credit card', status: 'upcoming', reminder_days: 5 },
    { id: bill4Id, name: 'Fiber Broadband Plan', provider: 'ACT Fibernet', amount: 1199, due_date: addDays(now, -2), category: 'Internet', status: 'paid', reminder_days: 3 },
  ];

  for (const b of bills) {
    execute(
      db,
      `INSERT INTO bills (id, user_id, name, provider, amount, due_date, category, status, reminder_days, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [b.id, userId, b.name, b.provider, b.amount, b.due_date, b.category, b.status, b.reminder_days, nowIso, nowIso]
    );
  }

  execute(
    db,
    `INSERT INTO payments (id, user_id, bill_id, title, provider, amount, paid_at, method, reference, is_demo, created_at)
     VALUES (?, ?, ?, 'Fiber Broadband Plan', 'ACT Fibernet', 1199, ?, 'UPI', 'UPI-48291034', 1, ?)`,
    [uuidv4(), userId, bill4Id, addDaysTime(now, -2, '14:20:00Z'), nowIso]
  );

  // 3. Subscriptions
  const subs = [
    { service_name: 'ACT Fibernet 300Mbps', category: 'Other', amount: 1199, billing_frequency: 'monthly', next_billing_date: addDays(now, 28), status: 'active' },
    { service_name: 'Google One 2TB', category: 'Cloud storage', amount: 650, billing_frequency: 'monthly', next_billing_date: addDays(now, 4), status: 'active' },
    { service_name: 'Netflix Standard', category: 'Streaming', amount: 649, billing_frequency: 'monthly', next_billing_date: addDays(now, 9), status: 'active' },
    { service_name: 'Notion Plus', category: 'Software', amount: 800, billing_frequency: 'monthly', next_billing_date: addDays(now, 15), status: 'active' },
    { service_name: 'Cult.fit Elite', category: 'Memberships', amount: 14990, billing_frequency: 'yearly', next_billing_date: addDays(now, 45), status: 'active' },
  ];

  for (const s of subs) {
    execute(
      db,
      `INSERT INTO subscriptions (id, user_id, service_name, category, amount, billing_frequency, next_billing_date, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [uuidv4(), userId, s.service_name, s.category, s.amount, s.billing_frequency, s.next_billing_date, s.status, nowIso, nowIso]
    );
  }

  // 4. Renewals
  const renewals = [
    {
      document_name: 'Vehicle Insurance (Honda City)',
      category: 'Vehicle insurance',
      provider: 'HDFC ERGO',
      expiry_date: addDays(now, 14),
      renewal_deadline: addDays(now, 12),
      reminder_intervals: '[30,7,1]',
      notes: 'Comprehensive zero-dep policy. NCB 35%.',
    },
    {
      document_name: 'Indian Passport Renewal',
      category: 'Passport',
      provider: 'Passport Seva',
      expiry_date: addDays(now, 180),
      renewal_deadline: addDays(now, 150),
      reminder_intervals: '[60,30,7]',
      notes: 'Schedule PSK appointment 2 months prior.',
    },
    {
      document_name: 'lifepilot-notes.in Domain',
      category: 'Domain names',
      provider: 'Cloudflare',
      expiry_date: addDays(now, 6),
      renewal_deadline: addDays(now, 5),
      reminder_intervals: '[30,7,1]',
      notes: 'Annual domain renewal.',
    },
  ];

  for (const r of renewals) {
    execute(
      db,
      `INSERT INTO renewals (id, user_id, document_name, category, provider, expiry_date, renewal_deadline, reminder_intervals, status, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 1, ?, ?)`,
      [uuidv4(), userId, r.document_name, r.category, r.provider, r.expiry_date, r.renewal_deadline, r.reminder_intervals, r.notes, nowIso, nowIso]
    );
  }

  // 5. Documents
  const docs = [
    {
      title: 'Vehicle Insurance Policy 2025–26',
      category: 'Insurance',
      file_name: 'honda_city_insurance_policy.pdf',
      file_type: 'application/pdf',
      file_size: 428190,
      expiry_date: addDays(now, 14),
      extracted_data: JSON.stringify({
        policyNumber: 'HE-2025-8839201',
        vehicleReg: 'KA-01-MJ-4821',
        insurer: 'HDFC ERGO General Insurance',
        idv: 'INR 8,40,000',
      }),
      notes: 'Current active policy document.',
    },
    {
      title: 'Passport — Aarav Mehta',
      category: 'Personal ID',
      file_name: 'passport_scan_front_back.pdf',
      file_type: 'application/pdf',
      file_size: 1120400,
      expiry_date: addDays(now, 180),
      extracted_data: JSON.stringify({
        fullName: 'Aarav Mehta',
        nationality: 'Indian',
        issuePlace: 'Bengaluru',
      }),
      notes: 'Used for travel bookings and KYC.',
    },
  ];

  for (const d of docs) {
    execute(
      db,
      `INSERT INTO documents (id, user_id, title, category, file_name, file_type, file_size, expiry_date, extracted_data, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [uuidv4(), userId, d.title, d.category, d.file_name, d.file_type, d.file_size, d.expiry_date, d.extracted_data, d.notes, nowIso, nowIso]
    );
  }

  // 6. Bookings
  const bookings = [
    {
      name: 'Dental Checkup & Cleaning',
      category: 'Appointment',
      provider: 'Clove Dental Indiranagar',
      date_time: addDaysTime(now, 3, '11:30'),
      location: '100 Feet Rd, Indiranagar',
      confirmation_ref: 'CLV-90412',
      status: 'confirmed',
      estimated_amount: 1200,
      notes: 'Arrive 10 minutes early.',
    },
    {
      name: 'Anniversary Dinner Table',
      category: 'Restaurant',
      provider: 'Burma Burma',
      date_time: addDaysTime(now, 5, '20:00'),
      location: 'Indiranagar, Bengaluru',
      confirmation_ref: 'DIN-55210',
      status: 'confirmed',
      estimated_amount: 2800,
      notes: 'Corner table requested.',
    },
  ];

  for (const b of bookings) {
    execute(
      db,
      `INSERT INTO bookings (id, user_id, name, category, provider, date_time, location, confirmation_ref, status, estimated_amount, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [uuidv4(), userId, b.name, b.category, b.provider, b.date_time, b.location, b.confirmation_ref, b.status, b.estimated_amount, b.notes, nowIso, nowIso]
    );
  }

  // 7. Travel Plan (Upcoming 3-day trip to Bangalore / Coorg)
  const itinerary = [
    { day: 1, title: 'Arrival & Indiranagar Walk', activities: ['Check-in at hotel (Est. ₹4,500/night)', 'Coffee at Third Wave', 'Evening walk at Cubbon Park'] },
    { day: 2, title: 'Lalbagh, Museums & Old Bengaluru', activities: ['Morning botanical garden visit', 'MTR lunch', 'Visvesvaraya Museum & MG Road'] },
    { day: 3, title: 'Nandi Hills Sunrise & Departure', activities: ['Early morning drive to Nandi Hills', 'Brunch & local shopping', 'Evening airport transfer'] },
  ];
  const checklist = [
    { item: 'Carry government photo ID', done: true },
    { item: 'Book airport cab', done: false },
    { item: 'Confirm hotel check-in time', done: false },
    { item: 'Pack light rain jacket', done: false },
  ];

  execute(
    db,
    `INSERT INTO trips (id, user_id, title, destination, start_date, end_date, budget, estimated_cost, travelers, preferences, itinerary, hotel_details, transport_details, checklist, status, is_demo, created_at, updated_at)
     VALUES (?, ?, '3-Day Bangalore Weekend Escape', 'Bangalore, India', ?, ?, 25000, 21500, 2, 'Cafes, parks, relaxed pace, boutique stay', ?, 'Boutique Stay in Indiranagar (Est. ₹4,500/night — not yet booked)', 'Flight + Airport Cab (Est. ₹9,000 total — not yet booked)', ?, 'planning', 1, ?, ?)`,
    [uuidv4(), userId, addDays(now, 10), addDays(now, 12), JSON.stringify(itinerary), JSON.stringify(checklist), nowIso, nowIso]
  );

  // 8. Grocery List + Items (8 of 12 purchased!)
  const listId = uuidv4();
  execute(
    db,
    `INSERT INTO grocery_lists (id, user_id, name, is_reusable, is_weekly, is_demo, created_at, updated_at)
     VALUES (?, ?, 'Weekly Essentials (2 People)', 1, 1, 1, ?, ?)`,
    [listId, userId, nowIso, nowIso]
  );

  const groceries = [
    { name: 'Bananas', quantity: '1 dozen', category: 'Fruits', priority: 'medium', purchased: 1 },
    { name: 'Apples', quantity: '1 kg', category: 'Fruits', priority: 'medium', purchased: 1 },
    { name: 'Spinach & Coriander', quantity: '2 bunches', category: 'Vegetables', priority: 'high', purchased: 1 },
    { name: 'Tomatoes', quantity: '1 kg', category: 'Vegetables', priority: 'high', purchased: 1 },
    { name: 'Onions', quantity: '2 kg', category: 'Vegetables', priority: 'medium', purchased: 1 },
    { name: 'A2 Milk', quantity: '2 litres', category: 'Dairy', priority: 'high', purchased: 1 },
    { name: 'Greek Yogurt', quantity: '400g', category: 'Dairy', priority: 'low', purchased: 1 },
    { name: 'Filter Coffee Powder', quantity: '250g', category: 'Beverages', priority: 'high', purchased: 1 },
    { name: 'Avocados', quantity: '2 pcs', category: 'Fruits', priority: 'low', purchased: 0 },
    { name: 'Paneer', quantity: '400g', category: 'Dairy', priority: 'medium', purchased: 0 },
    { name: 'Roasted Almonds', quantity: '250g', category: 'Snacks', priority: 'low', purchased: 0 },
    { name: 'Dishwash Liquid', quantity: '1 bottle', category: 'Household', priority: 'medium', purchased: 0 },
  ];

  for (const g of groceries) {
    execute(
      db,
      `INSERT INTO grocery_items (id, user_id, list_id, name, quantity, category, priority, purchased, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [uuidv4(), userId, listId, g.name, g.quantity, g.category, g.priority, g.purchased, nowIso, nowIso]
    );
  }

  // 9. Human Approval Request (Pending so user can test Approve/Reject/Edit immediately!)
  execute(
    db,
    `INSERT INTO approval_requests (id, user_id, action_type, title, description, estimated_amount, reason, payload, status, is_demo, created_at)
     VALUES (?, ?, 'bill_payment', 'Record Payment for BESCOM Electricity Bill', 'Mark BESCOM Electricity Bill (INR 2,450) as paid and log manual payment reference.', 2450, 'Bill is due in 2 days. Explicit approval is required before recording payment.', ?, 'pending', 1, ?)`,
    [uuidv4(), userId, JSON.stringify({ billId: bill1Id, amount: 2450, provider: 'BESCOM' }), nowIso]
  );

  // 10. Initial Activity Log
  execute(
    db,
    `INSERT INTO activity_logs (id, user_id, action, entity_type, details, created_at)
     VALUES (?, ?, 'demo_seeded', 'system', 'Initialized LifePilot AI demo workspace with sample bills, renewals, tasks, travel, and grocery data.', ?)`,
    [uuidv4(), userId, nowIso]
  );

  // 11. Sync Notifications from actual records
  syncNotificationsForUser(db, userId);
}
