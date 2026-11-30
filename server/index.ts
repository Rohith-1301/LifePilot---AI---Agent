import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { getDb, queryAll, queryOne, execute } from './db.js';
import { DEFAULT_USER_ID, ensureDefaultUser, seedDemoData } from './seed.js';
import { syncNotificationsForUser } from './notifications.js';
import { processAiMessage } from './ai.js';

const app = express();
const PORT = parseInt(process.env.PORT || '3001', 10);

const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    cb(null, safeName);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(uploadsDir));

function logActivity(db: any, userId: string, action: string, entityType: string, entityId: string, details: string) {
  execute(
    db,
    `INSERT INTO activity_logs (id, user_id, action, entity_type, entity_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [uuidv4(), userId, action, entityType, entityId, details, new Date().toISOString()]
  );
}

async function bootstrap() {
  const db = await getDb();
  ensureDefaultUser(db);
  seedDemoData(db, DEFAULT_USER_ID);

  // Health
  app.get('/api/health', (_req, res) => {
    const mode = process.env.GEMINI_API_KEY
      ? 'live_gemini'
      : process.env.OPENAI_API_KEY
      ? 'live_openai'
      : 'demo';
    res.json({ ok: true, aiMode: mode });
  });

  // User & Onboarding
  app.get('/api/user', (_req, res) => {
    const user = ensureDefaultUser(db);
    res.json(user);
  });

  app.patch('/api/user', (req, res) => {
    const user = ensureDefaultUser(db);
    const fields = [
      'name',
      'email',
      'timezone',
      'currency',
      'date_format',
      'reminder_days_default',
      'onboarding_completed',
      'ai_proactive',
      'notify_bills',
      'notify_renewals',
      'notify_tasks',
      'notify_approvals',
    ];
    const updates: string[] = [];
    const params: any[] = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(new Date().toISOString(), user.id);
      execute(db, `UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
      syncNotificationsForUser(db, user.id);
    }
    res.json(queryOne(db, 'SELECT * FROM users WHERE id = ?', [user.id]));
  });

  app.post('/api/onboarding', (req, res) => {
    const user = ensureDefaultUser(db);
    const { name, timezone, currency, reminder_days_default } = req.body;
    execute(
      db,
      `UPDATE users SET name = ?, timezone = ?, currency = ?, reminder_days_default = ?, onboarding_completed = 1, updated_at = ? WHERE id = ?`,
      [
        name || user.name,
        timezone || 'Asia/Kolkata',
        currency || 'INR',
        reminder_days_default ?? 3,
        new Date().toISOString(),
        user.id,
      ]
    );
    seedDemoData(db, user.id);
    syncNotificationsForUser(db, user.id);
    res.json(queryOne(db, 'SELECT * FROM users WHERE id = ?', [user.id]));
  });

  app.post('/api/demo/clear', (_req, res) => {
    const tables = [
      'tasks',
      'bills',
      'payments',
      'subscriptions',
      'renewals',
      'documents',
      'bookings',
      'trips',
      'grocery_items',
      'grocery_lists',
      'notifications',
      'approval_requests',
    ];
    for (const t of tables) {
      execute(db, `DELETE FROM ${t} WHERE user_id = ? AND is_demo = 1`, [DEFAULT_USER_ID]);
    }
    logActivity(db, DEFAULT_USER_ID, 'demo_cleared', 'system', '', 'Removed all demo records from workspace.');
    res.json({ ok: true });
  });

  app.post('/api/demo/restore', (_req, res) => {
    seedDemoData(db, DEFAULT_USER_ID);
    res.json({ ok: true });
  });

  // Dashboard Overview
  app.get('/api/dashboard', (_req, res) => {
    syncNotificationsForUser(db, DEFAULT_USER_ID);
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    const pendingTasks = queryAll<any>(
      db,
      `SELECT * FROM tasks WHERE user_id = ? AND status != 'completed' ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, due_date ASC`,
      [DEFAULT_USER_ID]
    );

    const unpaidBills = queryAll<any>(
      db,
      `SELECT * FROM bills WHERE user_id = ? AND status != 'paid' ORDER BY due_date ASC`,
      [DEFAULT_USER_ID]
    );

    const upcomingRenewals = queryAll<any>(
      db,
      `SELECT * FROM renewals WHERE user_id = ? AND status != 'renewed' ORDER BY expiry_date ASC`,
      [DEFAULT_USER_ID]
    );

    // Money Saved: strictly computed from archived/cancelled subscriptions (annualized monthly savings) - never fabricated!
    const archivedSubs = queryAll<any>(
      db,
      `SELECT * FROM subscriptions WHERE user_id = ? AND status = 'archived'`,
      [DEFAULT_USER_ID]
    );
    const moneySaved = archivedSubs.reduce(
      (sum, s) => sum + (s.billing_frequency === 'yearly' ? Math.round(s.amount / 12) : s.amount),
      0
    );

    // Upcoming deadlines timeline (bills + renewals + bookings + tasks)
    const bookings = queryAll<any>(
      db,
      `SELECT * FROM bookings WHERE user_id = ? AND status != 'cancelled' ORDER BY date_time ASC`,
      [DEFAULT_USER_ID]
    );

    const deadlines: any[] = [];
    for (const b of unpaidBills) {
      deadlines.push({ id: b.id, title: b.name, subtitle: b.provider, date: b.due_date, category: 'Bill', amount: b.amount, link: '/bills' });
    }
    for (const r of upcomingRenewals) {
      deadlines.push({ id: r.id, title: r.document_name, subtitle: r.category, date: r.expiry_date, category: 'Renewal', link: '/renewals' });
    }
    for (const bk of bookings) {
      deadlines.push({ id: bk.id, title: bk.name, subtitle: bk.provider, date: bk.date_time.split('T')[0], category: 'Booking', link: '/bookings' });
    }
    for (const t of pendingTasks.filter((x) => x.due_date && (x.category === 'Forms' || x.priority === 'high')).slice(0, 4)) {
      deadlines.push({ id: t.id, title: t.title, subtitle: t.category, date: t.due_date, category: t.category === 'Forms' ? 'Form' : 'Task', link: '/tasks' });
    }
    deadlines.sort((a, b) => a.date.localeCompare(b.date));

    // Weekly activity chart from real tasks table (last 7 days)
    const allTasks = queryAll<any>(db, `SELECT status, completed_at, created_at FROM tasks WHERE user_id = ?`, [DEFAULT_USER_ID]);
    const weeklyActivity: Array<{ day: string; completed: number; added: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dStr = d.toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
      const completedCount = allTasks.filter((t) => t.completed_at && t.completed_at.startsWith(dStr)).length;
      const addedCount = allTasks.filter((t) => t.created_at && t.created_at.startsWith(dStr)).length;
      weeklyActivity.push({ day: dayLabel, completed: completedCount, added: addedCount });
    }

    const pendingApprovals = queryOne<{ count: number }>(
      db,
      `SELECT COUNT(*) as count FROM approval_requests WHERE user_id = ? AND status = 'pending'`,
      [DEFAULT_USER_ID]
    );

    res.json({
      stats: {
        pendingTasksCount: pendingTasks.length,
        upcomingBillsCount: unpaidBills.length,
        upcomingBillsAmount: unpaidBills.reduce((s, b) => s + b.amount, 0),
        upcomingRenewalsCount: upcomingRenewals.length,
        moneySaved,
        archivedSubsCount: archivedSubs.length,
        pendingApprovalsCount: pendingApprovals?.count || 0,
      },
      todaysPriorities: pendingTasks.slice(0, 6),
      upcomingDeadlines: deadlines.slice(0, 8),
      weeklyActivity,
      todayStr,
    });
  });

  // Tasks CRUD
  app.get('/api/tasks', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM tasks WHERE user_id = ? ORDER BY due_date ASC, created_at DESC', [DEFAULT_USER_ID]));
  });

  app.post('/api/tasks', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { title, description = '', due_date = null, priority = 'medium', category = 'General', status = 'todo', reminder_at = null, notes = '' } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'Task title is required' });
    const completed_at = status === 'completed' ? now : null;
    execute(
      db,
      `INSERT INTO tasks (id, user_id, title, description, due_date, priority, category, status, reminder_at, notes, completed_at, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [id, DEFAULT_USER_ID, title.trim(), description, due_date, priority, category, status, reminder_at, notes, completed_at, now, now]
    );
    logActivity(db, DEFAULT_USER_ID, 'task_created', 'task', id, title.trim());
    syncNotificationsForUser(db, DEFAULT_USER_ID);
    res.status(201).json(queryOne(db, 'SELECT * FROM tasks WHERE id = ?', [id]));
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const existing = queryOne<any>(db, 'SELECT * FROM tasks WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    if (!existing) return res.status(404).json({ error: 'Task not found' });
    const now = new Date().toISOString();
    const fields = ['title', 'description', 'due_date', 'priority', 'category', 'status', 'reminder_at', 'notes'];
    const updates: string[] = [];
    const params: any[] = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (req.body.status !== undefined) {
      updates.push('completed_at = ?');
      params.push(req.body.status === 'completed' ? existing.completed_at || now : null);
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(now, req.params.id, DEFAULT_USER_ID);
      execute(db, `UPDATE tasks SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
      syncNotificationsForUser(db, DEFAULT_USER_ID);
    }
    res.json(queryOne(db, 'SELECT * FROM tasks WHERE id = ?', [req.params.id]));
  });

  app.delete('/api/tasks/:id', (req, res) => {
    execute(db, 'DELETE FROM tasks WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Bills & Payments
  app.get('/api/bills', (_req, res) => {
    const bills = queryAll<any>(db, 'SELECT * FROM bills WHERE user_id = ? ORDER BY due_date ASC', [DEFAULT_USER_ID]);
    const now = new Date();
    const enriched = bills.map((b) => {
      if (b.status === 'paid') return b;
      const diff = Math.ceil((new Date(b.due_date).getTime() - now.getTime()) / 86400000);
      const computedStatus = diff < 0 ? 'overdue' : diff <= 3 ? 'due_soon' : 'upcoming';
      return { ...b, status: computedStatus };
    });
    res.json(enriched);
  });

  app.post('/api/bills', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { name, provider, amount, due_date, category = 'Other', reminder_days = 3, notes = '' } = req.body;
    if (!name?.trim() || !provider?.trim() || amount === undefined || !due_date) {
      return res.status(400).json({ error: 'Name, provider, amount, and due date are required' });
    }
    execute(
      db,
      `INSERT INTO bills (id, user_id, name, provider, amount, due_date, category, status, reminder_days, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'upcoming', ?, ?, 0, ?, ?)`,
      [id, DEFAULT_USER_ID, name.trim(), provider.trim(), Number(amount), due_date, category, Number(reminder_days), notes, now, now]
    );
    logActivity(db, DEFAULT_USER_ID, 'bill_created', 'bill', id, `${name} (${amount})`);
    syncNotificationsForUser(db, DEFAULT_USER_ID);
    res.status(201).json(queryOne(db, 'SELECT * FROM bills WHERE id = ?', [id]));
  });

  app.patch('/api/bills/:id', (req, res) => {
    const fields = ['name', 'provider', 'amount', 'due_date', 'category', 'status', 'reminder_days', 'notes'];
    const updates: string[] = [];
    const params: any[] = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(new Date().toISOString(), req.params.id, DEFAULT_USER_ID);
      execute(db, `UPDATE bills SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
      syncNotificationsForUser(db, DEFAULT_USER_ID);
    }
    res.json(queryOne(db, 'SELECT * FROM bills WHERE id = ?', [req.params.id]));
  });

  app.post('/api/bills/:id/pay', (req, res) => {
    const bill = queryOne<any>(db, 'SELECT * FROM bills WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    if (!bill) return res.status(404).json({ error: 'Bill not found' });
    const now = new Date().toISOString();
    const { method = 'Manual', reference = `MAN-${Date.now().toString().slice(-6)}` } = req.body;
    execute(db, `UPDATE bills SET status = 'paid', updated_at = ? WHERE id = ?`, [now, bill.id]);
    const paymentId = uuidv4();
    execute(
      db,
      `INSERT INTO payments (id, user_id, bill_id, title, provider, amount, paid_at, method, reference, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [paymentId, DEFAULT_USER_ID, bill.id, bill.name, bill.provider, bill.amount, now, method, reference, bill.is_demo, now]
    );
    logActivity(db, DEFAULT_USER_ID, 'bill_paid_manual', 'bill', bill.id, `Recorded manual payment for ${bill.name} (${bill.amount})`);
    res.json({ bill: queryOne(db, 'SELECT * FROM bills WHERE id = ?', [bill.id]), payment: queryOne(db, 'SELECT * FROM payments WHERE id = ?', [paymentId]) });
  });

  app.delete('/api/bills/:id', (req, res) => {
    execute(db, 'DELETE FROM bills WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  app.get('/api/payments', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM payments WHERE user_id = ? ORDER BY paid_at DESC', [DEFAULT_USER_ID]));
  });

  // Subscriptions
  app.get('/api/subscriptions', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM subscriptions WHERE user_id = ? ORDER BY next_billing_date ASC', [DEFAULT_USER_ID]));
  });

  app.post('/api/subscriptions', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { service_name, category = 'Streaming', amount, billing_frequency = 'monthly', next_billing_date, reminder_days = 3, notes = '' } = req.body;
    if (!service_name?.trim() || amount === undefined || !next_billing_date) {
      return res.status(400).json({ error: 'Service name, amount, and next billing date are required' });
    }
    execute(
      db,
      `INSERT INTO subscriptions (id, user_id, service_name, category, amount, billing_frequency, next_billing_date, status, reminder_days, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, 0, ?, ?)`,
      [id, DEFAULT_USER_ID, service_name.trim(), category, Number(amount), billing_frequency, next_billing_date, Number(reminder_days), notes, now, now]
    );
    logActivity(db, DEFAULT_USER_ID, 'subscription_created', 'subscription', id, service_name.trim());
    res.status(201).json(queryOne(db, 'SELECT * FROM subscriptions WHERE id = ?', [id]));
  });

  app.patch('/api/subscriptions/:id', (req, res) => {
    const fields = ['service_name', 'category', 'amount', 'billing_frequency', 'next_billing_date', 'status', 'reminder_days', 'notes'];
    const updates: string[] = [];
    const params: any[] = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(new Date().toISOString(), req.params.id, DEFAULT_USER_ID);
      execute(db, `UPDATE subscriptions SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
    }
    res.json(queryOne(db, 'SELECT * FROM subscriptions WHERE id = ?', [req.params.id]));
  });

  app.delete('/api/subscriptions/:id', (req, res) => {
    execute(db, 'DELETE FROM subscriptions WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Renewals
  app.get('/api/renewals', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM renewals WHERE user_id = ? ORDER BY expiry_date ASC', [DEFAULT_USER_ID]));
  });

  app.post('/api/renewals', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { document_name, category = 'Other', provider = '', expiry_date, renewal_deadline, reminder_intervals = '[30,7,1]', notes = '' } = req.body;
    if (!document_name?.trim() || !expiry_date) {
      return res.status(400).json({ error: 'Document name and expiry date are required' });
    }
    execute(
      db,
      `INSERT INTO renewals (id, user_id, document_name, category, provider, expiry_date, renewal_deadline, reminder_intervals, status, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0, ?, ?)`,
      [id, DEFAULT_USER_ID, document_name.trim(), category, provider, expiry_date, renewal_deadline || expiry_date, typeof reminder_intervals === 'string' ? reminder_intervals : JSON.stringify(reminder_intervals), notes, now, now]
    );
    logActivity(db, DEFAULT_USER_ID, 'renewal_created', 'renewal', id, document_name.trim());
    syncNotificationsForUser(db, DEFAULT_USER_ID);
    res.status(201).json(queryOne(db, 'SELECT * FROM renewals WHERE id = ?', [id]));
  });

  app.patch('/api/renewals/:id', (req, res) => {
    const fields = ['document_name', 'category', 'provider', 'expiry_date', 'renewal_deadline', 'reminder_intervals', 'status', 'notes'];
    const updates: string[] = [];
    const params: any[] = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(f === 'reminder_intervals' && Array.isArray(req.body[f]) ? JSON.stringify(req.body[f]) : req.body[f]);
      }
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(new Date().toISOString(), req.params.id, DEFAULT_USER_ID);
      execute(db, `UPDATE renewals SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
      syncNotificationsForUser(db, DEFAULT_USER_ID);
    }
    res.json(queryOne(db, 'SELECT * FROM renewals WHERE id = ?', [req.params.id]));
  });

  app.delete('/api/renewals/:id', (req, res) => {
    execute(db, 'DELETE FROM renewals WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Documents & AI Form Assistant
  app.get('/api/documents', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM documents WHERE user_id = ? ORDER BY created_at DESC', [DEFAULT_USER_ID]));
  });

  app.post('/api/documents', upload.single('file'), (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { title, category = 'Personal ID', expiry_date = null, notes = '' } = req.body;
    const file = req.file;
    const fileName = file ? file.originalname : req.body.file_name || 'document.txt';
    const fileType = file ? file.mimetype : req.body.file_type || 'text/plain';
    const fileSize = file ? file.size : 0;
    const filePath = file ? `/uploads/${file.filename}` : '';

    if (!title?.trim()) return res.status(400).json({ error: 'Document title is required' });

    // Extract text if plain text / JSON / CSV
    let extracted: Record<string, string> = {};
    if (file && (file.mimetype.startsWith('text/') || file.originalname.endsWith('.txt') || file.originalname.endsWith('.json'))) {
      try {
        const raw = fs.readFileSync(file.path, 'utf-8').slice(0, 2000);
        extracted = { textSnippet: raw };
      } catch {
        // ignore read error
      }
    }

    execute(
      db,
      `INSERT INTO documents (id, user_id, title, category, file_name, file_type, file_size, file_path, extracted_data, expiry_date, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [id, DEFAULT_USER_ID, title.trim(), category, fileName, fileType, fileSize, filePath, JSON.stringify(extracted), expiry_date || null, notes, now, now]
    );
    logActivity(db, DEFAULT_USER_ID, 'document_uploaded', 'document', id, title.trim());
    res.status(201).json(queryOne(db, 'SELECT * FROM documents WHERE id = ?', [id]));
  });

  app.post('/api/documents/:id/suggest-form', (req, res) => {
    const doc = queryOne<any>(db, 'SELECT * FROM documents WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    const user = ensureDefaultUser(db);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    let extracted: Record<string, any> = {};
    try {
      extracted = JSON.parse(doc.extracted_data || '{}');
    } catch {
      extracted = {};
    }

    // Never invent missing personal information! Only suggest from stored user/doc data.
    const fields = [
      { key: 'applicantName', label: 'Applicant Full Name', value: extracted.fullName || user.name || '', source: extracted.fullName ? 'Document' : 'Profile' },
      { key: 'email', label: 'Email Address', value: user.email || '', source: 'Profile' },
      { key: 'policyOrRef', label: 'Policy / Reference Number', value: extracted.policyNumber || '', source: extracted.policyNumber ? 'Document' : 'Missing (enter manually)' },
      { key: 'vehicleOrId', label: 'Vehicle / ID Number', value: extracted.vehicleReg || '', source: extracted.vehicleReg ? 'Document' : 'Missing (enter manually)' },
      { key: 'expiryDate', label: 'Current Expiry Date', value: doc.expiry_date || '', source: doc.expiry_date ? 'Document' : 'Missing (enter manually)' },
    ];

    res.json({ documentTitle: doc.title, fields });
  });

  app.delete('/api/documents/:id', (req, res) => {
    execute(db, 'DELETE FROM documents WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Bookings
  app.get('/api/bookings', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM bookings WHERE user_id = ? ORDER BY date_time ASC', [DEFAULT_USER_ID]));
  });

  app.post('/api/bookings', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { name, category = 'Appointment', provider, date_time, location = '', confirmation_ref = '', status = 'confirmed', estimated_amount = 0, notes = '' } = req.body;
    if (!name?.trim() || !provider?.trim() || !date_time) {
      return res.status(400).json({ error: 'Name, provider, and date/time are required' });
    }
    execute(
      db,
      `INSERT INTO bookings (id, user_id, name, category, provider, date_time, location, confirmation_ref, status, estimated_amount, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [id, DEFAULT_USER_ID, name.trim(), category, provider.trim(), date_time, location, confirmation_ref, status, Number(estimated_amount), notes, now, now]
    );
    logActivity(db, DEFAULT_USER_ID, 'booking_created', 'booking', id, name.trim());
    res.status(201).json(queryOne(db, 'SELECT * FROM bookings WHERE id = ?', [id]));
  });

  app.patch('/api/bookings/:id', (req, res) => {
    const fields = ['name', 'category', 'provider', 'date_time', 'location', 'confirmation_ref', 'status', 'estimated_amount', 'notes'];
    const updates: string[] = [];
    const params: any[] = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(req.body[f]);
      }
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(new Date().toISOString(), req.params.id, DEFAULT_USER_ID);
      execute(db, `UPDATE bookings SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
    }
    res.json(queryOne(db, 'SELECT * FROM bookings WHERE id = ?', [req.params.id]));
  });

  app.delete('/api/bookings/:id', (req, res) => {
    execute(db, 'DELETE FROM bookings WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Trips
  app.get('/api/trips', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM trips WHERE user_id = ? ORDER BY start_date ASC', [DEFAULT_USER_ID]));
  });

  app.post('/api/trips', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const {
      title,
      destination,
      start_date,
      end_date,
      budget = 0,
      travelers = 1,
      preferences = '',
      hotel_details = 'Not yet booked',
      transport_details = 'Not yet booked',
      generate_ai = true,
    } = req.body;

    if (!destination?.trim() || !start_date || !end_date) {
      return res.status(400).json({ error: 'Destination, start date, and end date are required' });
    }

    const start = new Date(start_date);
    const end = new Date(end_date);
    const days = Math.max(1, Math.min(10, Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1));
    const estCost = Number(budget) > 0 ? Math.round(Number(budget) * 0.85) : days * 6000 * Number(travelers);

    const itinerary = generate_ai
      ? Array.from({ length: days }, (_, idx) => ({
          day: idx + 1,
          title: idx === 0 ? `Arrival & Explore ${destination}` : idx === days - 1 ? `Wrap-up & Return` : `Day ${idx + 1} in ${destination}`,
          activities:
            idx === 0
              ? [`Check-in & freshen up (hotel not yet booked)`, `Neighborhood walk & local dinner`]
              : idx === days - 1
              ? [`Morning cafe & packing`, `Airport/station transfer`]
              : [`Visit key highlights (${preferences || 'sightseeing'})`, `Local cuisine lunch`, `Evening leisure`],
        }))
      : [];

    const checklist = [
      { item: 'Carry valid ID / passport', done: false },
      { item: 'Confirm accommodation booking', done: false },
      { item: 'Check weather forecast & pack', done: false },
    ];

    execute(
      db,
      `INSERT INTO trips (id, user_id, title, destination, start_date, end_date, budget, estimated_cost, travelers, preferences, itinerary, hotel_details, transport_details, checklist, status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'planning', 0, ?, ?)`,
      [
        id,
        DEFAULT_USER_ID,
        title?.trim() || `${days}-Day ${destination} Trip`,
        destination.trim(),
        start_date,
        end_date,
        Number(budget),
        estCost,
        Number(travelers),
        preferences,
        JSON.stringify(itinerary),
        hotel_details,
        transport_details,
        JSON.stringify(checklist),
        now,
        now,
      ]
    );
    logActivity(db, DEFAULT_USER_ID, 'trip_created', 'trip', id, destination.trim());
    res.status(201).json(queryOne(db, 'SELECT * FROM trips WHERE id = ?', [id]));
  });

  app.patch('/api/trips/:id', (req, res) => {
    const fields = ['title', 'destination', 'start_date', 'end_date', 'budget', 'estimated_cost', 'travelers', 'preferences', 'itinerary', 'hotel_details', 'transport_details', 'checklist', 'status'];
    const updates: string[] = [];
    const params: any[] = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(typeof req.body[f] === 'object' ? JSON.stringify(req.body[f]) : req.body[f]);
      }
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(new Date().toISOString(), req.params.id, DEFAULT_USER_ID);
      execute(db, `UPDATE trips SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
    }
    res.json(queryOne(db, 'SELECT * FROM trips WHERE id = ?', [req.params.id]));
  });

  app.delete('/api/trips/:id', (req, res) => {
    execute(db, 'DELETE FROM trips WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Groceries
  app.get('/api/groceries/lists', (_req, res) => {
    const lists = queryAll<any>(db, 'SELECT * FROM grocery_lists WHERE user_id = ? ORDER BY is_weekly DESC, created_at DESC', [DEFAULT_USER_ID]);
    const items = queryAll<any>(db, 'SELECT * FROM grocery_items WHERE user_id = ? ORDER BY purchased ASC, created_at ASC', [DEFAULT_USER_ID]);
    res.json(lists.map((l) => ({ ...l, items: items.filter((i) => i.list_id === l.id) })));
  });

  app.post('/api/groceries/lists', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { name, is_reusable = 0, is_weekly = 0 } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'List name is required' });
    execute(
      db,
      `INSERT INTO grocery_lists (id, user_id, name, is_reusable, is_weekly, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      [id, DEFAULT_USER_ID, name.trim(), is_reusable ? 1 : 0, is_weekly ? 1 : 0, now, now]
    );
    res.status(201).json({ ...queryOne(db, 'SELECT * FROM grocery_lists WHERE id = ?', [id]), items: [] });
  });

  app.post('/api/groceries/save-draft', (req, res) => {
    const { listName = 'Weekly Grocery List', items = [] } = req.body;
    const listId = uuidv4();
    const now = new Date().toISOString();
    execute(
      db,
      `INSERT INTO grocery_lists (id, user_id, name, is_reusable, is_weekly, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, 1, 1, 0, ?, ?)`,
      [listId, DEFAULT_USER_ID, listName, now, now]
    );
    for (const item of items) {
      if (!item.name?.trim()) continue;
      execute(
        db,
        `INSERT INTO grocery_items (id, user_id, list_id, name, quantity, category, priority, purchased, is_demo, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
        [uuidv4(), DEFAULT_USER_ID, listId, item.name.trim(), item.quantity || '1', item.category || 'Other', item.priority || 'medium', now, now]
      );
    }
    logActivity(db, DEFAULT_USER_ID, 'grocery_list_saved', 'grocery_list', listId, `${listName} (${items.length} items)`);
    res.status(201).json({ id: listId, name: listName });
  });

  app.delete('/api/groceries/lists/:id', (req, res) => {
    execute(db, 'DELETE FROM grocery_lists WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  app.post('/api/groceries/items', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { list_id, name, quantity = '1', category = 'Other', priority = 'medium' } = req.body;
    if (!list_id || !name?.trim()) return res.status(400).json({ error: 'List ID and item name are required' });
    execute(
      db,
      `INSERT INTO grocery_items (id, user_id, list_id, name, quantity, category, priority, purchased, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
      [id, DEFAULT_USER_ID, list_id, name.trim(), quantity, category, priority, now, now]
    );
    res.status(201).json(queryOne(db, 'SELECT * FROM grocery_items WHERE id = ?', [id]));
  });

  app.patch('/api/groceries/items/:id', (req, res) => {
    const fields = ['name', 'quantity', 'category', 'priority', 'purchased'];
    const updates: string[] = [];
    const params: any[] = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        updates.push(`${f} = ?`);
        params.push(f === 'purchased' ? (req.body[f] ? 1 : 0) : req.body[f]);
      }
    }
    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(new Date().toISOString(), req.params.id, DEFAULT_USER_ID);
      execute(db, `UPDATE grocery_items SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
    }
    res.json(queryOne(db, 'SELECT * FROM grocery_items WHERE id = ?', [req.params.id]));
  });

  app.delete('/api/groceries/items/:id', (req, res) => {
    execute(db, 'DELETE FROM grocery_items WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Notifications
  app.get('/api/notifications', (_req, res) => {
    syncNotificationsForUser(db, DEFAULT_USER_ID);
    res.json(queryAll(db, 'SELECT * FROM notifications WHERE user_id = ? ORDER BY is_read ASC, created_at DESC', [DEFAULT_USER_ID]));
  });

  app.patch('/api/notifications/:id/read', (req, res) => {
    execute(db, 'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', (_req, res) => {
    execute(db, 'UPDATE notifications SET is_read = 1 WHERE user_id = ?', [DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Human Approval System
  app.get('/api/approvals', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM approval_requests WHERE user_id = ? ORDER BY CASE status WHEN \'pending\' THEN 0 ELSE 1 END, created_at DESC', [DEFAULT_USER_ID]));
  });

  app.post('/api/approvals', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const { action_type, title, description, estimated_amount = 0, reason, payload = {} } = req.body;
    execute(
      db,
      `INSERT INTO approval_requests (id, user_id, action_type, title, description, estimated_amount, reason, payload, status, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?)`,
      [id, DEFAULT_USER_ID, action_type, title, description, Number(estimated_amount), reason, JSON.stringify(payload), now]
    );
    logActivity(db, DEFAULT_USER_ID, 'approval_created', 'approval_request', id, title);
    syncNotificationsForUser(db, DEFAULT_USER_ID);
    res.status(201).json(queryOne(db, 'SELECT * FROM approval_requests WHERE id = ?', [id]));
  });

  app.post('/api/approvals/:id/decide', (req, res) => {
    const approval = queryOne<any>(db, 'SELECT * FROM approval_requests WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    if (!approval) return res.status(404).json({ error: 'Approval request not found' });
    if (approval.status !== 'pending') return res.status(400).json({ error: 'Approval request already decided' });

    const { decision, editedTitle, editedAmount } = req.body; // 'approved' | 'rejected'
    const now = new Date().toISOString();
    let executionResult = '';

    if (decision === 'approved') {
      let payload: any = {};
      try {
        payload = JSON.parse(approval.payload || '{}');
      } catch {
        payload = {};
      }

      if (approval.action_type === 'bill_payment' && payload.billId) {
        const bill = queryOne<any>(db, 'SELECT * FROM bills WHERE id = ?', [payload.billId]);
        if (bill) {
          const amt = editedAmount !== undefined ? Number(editedAmount) : bill.amount;
          execute(db, `UPDATE bills SET status = 'paid', updated_at = ? WHERE id = ?`, [now, bill.id]);
          execute(
            db,
            `INSERT INTO payments (id, user_id, bill_id, title, provider, amount, paid_at, method, reference, is_demo, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'Approved Manual', ?, ?, ?)`,
            [uuidv4(), DEFAULT_USER_ID, bill.id, bill.name, bill.provider, amt, now, `APR-${Date.now().toString().slice(-6)}`, bill.is_demo, now]
          );
          executionResult = `Recorded payment for ${bill.name} (${amt}).`;
        }
      } else if (approval.action_type === 'cancel_subscription' && payload.subscriptionId) {
        execute(db, `UPDATE subscriptions SET status = 'archived', updated_at = ? WHERE id = ?`, [now, payload.subscriptionId]);
        executionResult = `Archived subscription ${payload.serviceName || ''}.`;
      } else if (approval.action_type === 'confirm_booking') {
        execute(
          db,
          `INSERT INTO bookings (id, user_id, name, category, provider, date_time, location, confirmation_ref, status, estimated_amount, notes, is_demo, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'Pending Provider Confirmation', ?, '', ?, 'pending', ?, 'Approved via Human Approval System', 0, ?, ?)`,
          [uuidv4(), DEFAULT_USER_ID, editedTitle || payload.name || approval.title, payload.category || 'Hotel', new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16), `REQ-${Date.now().toString().slice(-5)}`, editedAmount ?? approval.estimated_amount, now, now]
        );
        executionResult = `Created booking record (awaiting external provider confirmation).`;
      } else {
        executionResult = `Action "${editedTitle || approval.title}" approved and logged.`;
      }

      execute(
        db,
        `UPDATE approval_requests SET status = 'approved', title = ?, estimated_amount = ?, reviewed_at = ?, execution_result = ? WHERE id = ?`,
        [editedTitle || approval.title, editedAmount !== undefined ? Number(editedAmount) : approval.estimated_amount, now, executionResult, approval.id]
      );
      logActivity(db, DEFAULT_USER_ID, 'approval_approved', 'approval_request', approval.id, executionResult);
    } else {
      executionResult = 'Rejected by user. No changes were executed.';
      execute(
        db,
        `UPDATE approval_requests SET status = 'rejected', reviewed_at = ?, execution_result = ? WHERE id = ?`,
        [now, executionResult, approval.id]
      );
      logActivity(db, DEFAULT_USER_ID, 'approval_rejected', 'approval_request', approval.id, approval.title);
    }

    res.json(queryOne(db, 'SELECT * FROM approval_requests WHERE id = ?', [approval.id]));
  });

  app.get('/api/activity-logs', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', [DEFAULT_USER_ID]));
  });

  // AI Conversations & Messages
  app.get('/api/conversations', (_req, res) => {
    res.json(queryAll(db, 'SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC', [DEFAULT_USER_ID]));
  });

  app.post('/api/conversations', (req, res) => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const title = req.body.title || 'LifePilot Assistant';
    execute(
      db,
      `INSERT INTO conversations (id, user_id, title, pending_intent, created_at, updated_at) VALUES (?, ?, ?, '', ?, ?)`,
      [id, DEFAULT_USER_ID, title, now, now]
    );
    execute(
      db,
      `INSERT INTO messages (id, conversation_id, role, content, metadata, created_at) VALUES (?, ?, 'assistant', ?, ?, ?)`,
      [
        uuidv4(),
        id,
        `Hi! I'm **LifePilot AI**. Tell me what you need to organize—bills, renewals, travel plans, groceries, or tasks—and I'll handle the setup while asking for your approval on any sensitive actions.`,
        JSON.stringify({ classification: 'General', mode: process.env.GEMINI_API_KEY ? 'live_gemini' : process.env.OPENAI_API_KEY ? 'live_openai' : 'demo' }),
        now,
      ]
    );
    res.status(201).json(queryOne(db, 'SELECT * FROM conversations WHERE id = ?', [id]));
  });

  app.get('/api/conversations/:id/messages', (req, res) => {
    res.json(queryAll(db, 'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC', [req.params.id]));
  });

  app.post('/api/conversations/:id/messages', async (req, res) => {
    const { content } = req.body;
    if (!content?.trim()) return res.status(400).json({ error: 'Message content is required' });

    const convId = req.params.id;
    const conv = queryOne<any>(db, 'SELECT * FROM conversations WHERE id = ? AND user_id = ?', [convId, DEFAULT_USER_ID]);
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });

    const now = new Date().toISOString();
    const userMsgId = uuidv4();
    execute(
      db,
      `INSERT INTO messages (id, conversation_id, role, content, metadata, created_at) VALUES (?, ?, 'user', ?, '{}', ?)`,
      [userMsgId, convId, content.trim(), now]
    );

    if (conv.title === 'LifePilot Assistant' || conv.title === 'New Conversation') {
      execute(db, `UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?`, [content.trim().slice(0, 42), now, convId]);
    }

    const aiResult = await processAiMessage(db, DEFAULT_USER_ID, convId, content.trim());
    const aiMsgId = uuidv4();
    const aiNow = new Date().toISOString();
    execute(
      db,
      `INSERT INTO messages (id, conversation_id, role, content, metadata, created_at) VALUES (?, ?, 'assistant', ?, ?, ?)`,
      [aiMsgId, convId, aiResult.reply, JSON.stringify(aiResult), aiNow]
    );

    res.json({
      userMessage: queryOne(db, 'SELECT * FROM messages WHERE id = ?', [userMsgId]),
      assistantMessage: queryOne(db, 'SELECT * FROM messages WHERE id = ?', [aiMsgId]),
    });
  });

  app.delete('/api/conversations/:id', (req, res) => {
    execute(db, 'DELETE FROM conversations WHERE id = ? AND user_id = ?', [req.params.id, DEFAULT_USER_ID]);
    res.json({ ok: true });
  });

  // Global Search
  app.get('/api/search', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) return res.json([]);
    const like = `%${q}%`;
    const results: any[] = [];

    const tasks = queryAll<any>(db, `SELECT id, title, category, due_date FROM tasks WHERE user_id = ? AND (LOWER(title) LIKE ? OR LOWER(category) LIKE ?) LIMIT 5`, [DEFAULT_USER_ID, like, like]);
    tasks.forEach((t) => results.push({ type: 'Task', title: t.title, subtitle: t.category, link: '/tasks' }));

    const bills = queryAll<any>(db, `SELECT id, name, provider, amount FROM bills WHERE user_id = ? AND (LOWER(name) LIKE ? OR LOWER(provider) LIKE ?) LIMIT 5`, [DEFAULT_USER_ID, like, like]);
    bills.forEach((b) => results.push({ type: 'Bill', title: b.name, subtitle: b.provider, link: '/bills' }));

    const subs = queryAll<any>(db, `SELECT id, service_name, category FROM subscriptions WHERE user_id = ? AND LOWER(service_name) LIKE ? LIMIT 5`, [DEFAULT_USER_ID, like]);
    subs.forEach((s) => results.push({ type: 'Subscription', title: s.service_name, subtitle: s.category, link: '/subscriptions' }));

    const renewals = queryAll<any>(db, `SELECT id, document_name, expiry_date FROM renewals WHERE user_id = ? AND LOWER(document_name) LIKE ? LIMIT 5`, [DEFAULT_USER_ID, like]);
    renewals.forEach((r) => results.push({ type: 'Renewal', title: r.document_name, subtitle: `Expires ${r.expiry_date}`, link: '/renewals' }));

    const trips = queryAll<any>(db, `SELECT id, title, destination FROM trips WHERE user_id = ? AND (LOWER(title) LIKE ? OR LOWER(destination) LIKE ?) LIMIT 5`, [DEFAULT_USER_ID, like, like]);
    trips.forEach((tr) => results.push({ type: 'Trip', title: tr.title, subtitle: tr.destination, link: '/travel' }));

    res.json(results);
  });

  // Serve built frontend in production if present
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`LifePilot AI server running on http://localhost:${PORT}`);
  });
}

bootstrap();
