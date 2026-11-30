import { Database } from 'sql.js';
import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, execute } from './db.js';

export function syncNotificationsForUser(db: Database, userId: string): void {
  const user = queryOne<any>(db, 'SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) return;

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  const existing = queryAll<any>(
    db,
    'SELECT source_id, type FROM notifications WHERE user_id = ?',
    [userId]
  );
  const existingKeys = new Set(existing.map((n) => `${n.type}:${n.source_id}`));

  const insertNotif = (
    type: string,
    title: string,
    message: string,
    link: string,
    sourceId: string,
    isDemo: number
  ) => {
    const key = `${type}:${sourceId}`;
    if (existingKeys.has(key)) return;
    existingKeys.add(key);
    execute(
      db,
      `INSERT INTO notifications (id, user_id, type, title, message, link, source_id, is_read, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [uuidv4(), userId, type, title, message, link, sourceId, isDemo, now.toISOString()]
    );
  };

  // 1. Bills due soon or overdue
  if (user.notify_bills) {
    const bills = queryAll<any>(
      db,
      `SELECT * FROM bills WHERE user_id = ? AND status != 'paid'`,
      [userId]
    );
    for (const bill of bills) {
      const due = new Date(bill.due_date);
      const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= (bill.reminder_days || 3)) {
        const statusLabel = diffDays < 0 ? 'Overdue' : diffDays === 0 ? 'Due today' : `Due in ${diffDays}d`;
        insertNotif(
          'bill',
          `Bill ${statusLabel}: ${bill.name}`,
          `${bill.provider} — ${user.currency} ${bill.amount.toLocaleString()} (Due ${bill.due_date})`,
          '/bills',
          bill.id,
          bill.is_demo
        );
      }
    }
  }

  // 2. Renewals approaching
  if (user.notify_renewals) {
    const renewals = queryAll<any>(
      db,
      `SELECT * FROM renewals WHERE user_id = ? AND status != 'renewed'`,
      [userId]
    );
    for (const r of renewals) {
      const exp = new Date(r.expiry_date);
      const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      let intervals: number[] = [30, 7, 1];
      try {
        intervals = JSON.parse(r.reminder_intervals || '[30,7,1]');
      } catch {
        intervals = [30, 7, 1];
      }
      const maxInterval = Math.max(...intervals, 7);
      if (diffDays <= maxInterval) {
        insertNotif(
          'renewal',
          `Renewal Alert: ${r.document_name}`,
          diffDays < 0
            ? `Expired ${Math.abs(diffDays)} days ago on ${r.expiry_date}`
            : `Expires in ${diffDays} days (${r.expiry_date})`,
          '/renewals',
          r.id,
          r.is_demo
        );
      }
    }
  }

  // 3. Tasks due today or overdue
  if (user.notify_tasks) {
    const tasks = queryAll<any>(
      db,
      `SELECT * FROM tasks WHERE user_id = ? AND status != 'completed' AND due_date IS NOT NULL`,
      [userId]
    );
    for (const t of tasks) {
      if (t.due_date <= todayStr) {
        insertNotif(
          'task',
          t.due_date < todayStr ? `Overdue Task: ${t.title}` : `Task Due Today: ${t.title}`,
          `Category: ${t.category} • Priority: ${t.priority}`,
          '/tasks',
          t.id,
          t.is_demo
        );
      }
    }
  }

  // 4. Pending approvals
  if (user.notify_approvals) {
    const approvals = queryAll<any>(
      db,
      `SELECT * FROM approval_requests WHERE user_id = ? AND status = 'pending'`,
      [userId]
    );
    for (const a of approvals) {
      insertNotif(
        'approval',
        `Approval Required: ${a.title}`,
        a.description,
        '/approvals',
        a.id,
        a.is_demo
      );
    }
  }
}
