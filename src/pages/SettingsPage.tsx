import React, { useEffect, useState } from 'react';
import { Save, Database, Shield, Sparkles, Bell, Trash2, RotateCcw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';
import { ConfirmDialog } from '../components/Modal';

export function SettingsPage() {
  const { user, aiMode, refreshUser, refreshBadges, showToast } = useApp();
  const [form, setForm] = useState({
    name: '',
    email: '',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    date_format: 'DD/MM/YYYY',
    reminder_days_default: 3,
    ai_proactive: 1,
    notify_bills: 1,
    notify_renewals: 1,
    notify_tasks: 1,
    notify_approvals: 1,
  });
  const [clearDemoOpen, setClearDemoOpen] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        email: user.email || '',
        timezone: user.timezone || 'Asia/Kolkata',
        currency: user.currency || 'INR',
        date_format: user.date_format || 'DD/MM/YYYY',
        reminder_days_default: user.reminder_days_default ?? 3,
        ai_proactive: user.ai_proactive ?? 1,
        notify_bills: user.notify_bills ?? 1,
        notify_renewals: user.notify_renewals ?? 1,
        notify_tasks: user.notify_tasks ?? 1,
        notify_approvals: user.notify_approvals ?? 1,
      });
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/user', { method: 'PATCH', body: JSON.stringify(form) });
      await Promise.all([refreshUser(), refreshBadges()]);
      showToast('Settings saved');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const clearDemoData = async () => {
    await apiFetch('/api/demo/clear', { method: 'POST' });
    await refreshBadges();
    showToast('Demo data removed. Your workspace is now clean.');
  };

  const restoreDemoData = async () => {
    await apiFetch('/api/demo/restore', { method: 'POST' });
    await refreshBadges();
    showToast('Demo data restored');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#202923]">Settings &amp; Profile</h2>
        <p className="text-xs text-[#77827B] mt-0.5">Configure your profile, regional preferences, notifications, and workspace data</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Personal Profile & Regional */}
        <div className="lp-card p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#202923]">Personal Profile &amp; Account Preferences</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Preferred Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="lp-input" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="lp-input" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Timezone</label>
              <select value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className="lp-input">
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="America/New_York">America/New_York (EST)</option>
                <option value="Europe/London">Europe/London (GMT)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Currency</label>
              <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="lp-input">
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date Format</label>
              <select value={form.date_format} onChange={(e) => setForm({ ...form, date_format: e.target.value })} className="lp-input">
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>
          </div>
        </div>

        {/* Notifications & Reminders */}
        <div className="lp-card p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#202923] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#25866B]" /> Notification &amp; Reminder Preferences
          </h3>
          <div className="max-w-xs">
            <label className="block text-xs font-medium mb-1">Default Bill Reminder (days before due)</label>
            <input
              type="number"
              min={1}
              max={30}
              value={form.reminder_days_default}
              onChange={(e) => setForm({ ...form, reminder_days_default: Number(e.target.value) })}
              className="lp-input"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              { key: 'notify_bills', label: 'Upcoming & overdue bill alerts' },
              { key: 'notify_renewals', label: 'Document & insurance renewal alerts' },
              { key: 'notify_tasks', label: 'Task deadline reminders' },
              { key: 'notify_approvals', label: 'Pending human approval alerts' },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2.5 p-3 rounded-[12px] bg-[#F8FAF8] border border-[#E8EEE9] cursor-pointer text-xs font-medium">
                <input
                  type="checkbox"
                  checked={Boolean((form as any)[item.key])}
                  onChange={(e) => setForm({ ...form, [item.key]: e.target.checked ? 1 : 0 })}
                  className="accent-[#25866B] w-4 h-4"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* AI & Connected Applications */}
        <div className="lp-card p-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#202923] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#25866B]" /> AI Assistant &amp; Connected Integrations
          </h3>
          <div className="p-3.5 rounded-[12px] bg-[#EFF8F2] border border-[#BCE3CE] text-xs text-[#202923]">
            <strong>Current AI Mode:</strong>{' '}
            {aiMode === 'demo'
              ? 'Demo Mode (Deterministic NLU + real SQLite persistence). To enable a live LLM, set GEMINI_API_KEY or OPENAI_API_KEY in your server .env file.'
              : `Connected (${aiMode})`}
          </div>
          <label className="flex items-center gap-2.5 p-3 rounded-[12px] bg-[#F8FAF8] border border-[#E8EEE9] cursor-pointer text-xs font-medium">
            <input
              type="checkbox"
              checked={Boolean(form.ai_proactive)}
              onChange={(e) => setForm({ ...form, ai_proactive: e.target.checked ? 1 : 0 })}
              className="accent-[#25866B] w-4 h-4"
            />
            <span>Require explicit human approval before any payment, cancellation, booking, or form submission</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="lp-btn-primary">
            <Save className="w-4 h-4" /> Save Preferences
          </button>
        </div>
      </form>

      {/* Data Management & Security */}
      <div className="lp-card p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#202923] flex items-center gap-2">
          <Database className="w-4 h-4 text-[#25866B]" /> Data Management &amp; Privacy
        </h3>
        <p className="text-xs text-[#77827B]">
          All your records are persisted locally in SQLite (<code className="bg-[#F1F7F2] px-1.5 py-0.5 rounded">data/lifepilot.db</code>). Sample records are labeled with a &quot;Sample&quot; badge.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => setClearDemoOpen(true)} className="lp-btn-outline text-[#DC2626] hover:bg-[#FEF2F2]">
            <Trash2 className="w-4 h-4" /> Remove Demo Data
          </button>
          <button type="button" onClick={restoreDemoData} className="lp-btn-secondary">
            <RotateCcw className="w-4 h-4" /> Restore Demo Data
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#77827B] pt-2 border-t border-[#E8EEE9]">
          <Shield className="w-4 h-4 text-[#25866B]" />
          <span>No API keys are ever exposed to the frontend. External payments are disabled by default.</span>
        </div>
      </div>

      <ConfirmDialog
        open={clearDemoOpen}
        onClose={() => setClearDemoOpen(false)}
        onConfirm={clearDemoData}
        title="Remove Demo Data"
        message="This will remove all records marked as Sample while keeping any real tasks, bills, or lists you created."
        confirmLabel="Remove Sample Data"
      />
    </div>
  );
}
