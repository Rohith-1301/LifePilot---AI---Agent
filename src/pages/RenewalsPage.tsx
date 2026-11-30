import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, RefreshCw, Bell, Pencil, Trash2, CheckCircle2, Clock, Cloud, Shield, Globe } from 'lucide-react';
import { apiFetch, formatDate, daysUntil } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, ConfirmDialog, DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

const CATEGORIES = ['Vehicle insurance', 'Driving licence', 'Passport', 'Vehicle registration', 'Domain names', 'Memberships', 'Other'];

const CAT_PILL: Record<string, string> = {
  'Domain names': 'bg-[#DBEAFE] text-[#1D4ED8]',
  'Vehicle insurance': 'bg-[#DFF3E9] text-[#25866B]',
  Passport: 'bg-[#E0F2FE] text-[#0369A1]',
  'Driving licence': 'bg-[#FEF3C7] text-[#B45309]',
};

function ProviderBadge({ provider }: { provider: string }) {
  const p = (provider || '').toLowerCase();
  if (p.includes('cloudflare')) {
    return (
      <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#FFF7ED] text-[#EA580C]">
        <Cloud className="w-3 h-3 fill-[#EA580C]/30" />
      </span>
    );
  }
  if (p.includes('hdfc')) {
    return (
      <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#FEF2F2] text-[#DC2626]">
        <Shield className="w-3 h-3 fill-[#DC2626]/20" />
      </span>
    );
  }
  if (p.includes('passport')) {
    return (
      <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#EFF6FF] text-[#1D4ED8]">
        <Globe className="w-3 h-3" />
      </span>
    );
  }
  return null;
}

export function RenewalsPage() {
  const { user, refreshBadges, showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [renewals, setRenewals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [form, setForm] = useState({
    document_name: '',
    category: 'Vehicle insurance',
    provider: '',
    expiry_date: '',
    renewal_deadline: '',
    intervalsText: '30, 7, 1',
    notes: '',
  });

  const loadRenewals = useCallback(async () => {
    try {
      setRenewals(await apiFetch<any[]>('/api/renewals'));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadRenewals();
  }, [loadRenewals]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNew();
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const openNew = () => {
    setEditing(null);
    setForm({ document_name: '', category: 'Vehicle insurance', provider: '', expiry_date: '', renewal_deadline: '', intervalsText: '30, 7, 1', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (r: any) => {
    setEditing(r);
    let intervals = '30, 7, 1';
    try {
      intervals = JSON.parse(r.reminder_intervals || '[30,7,1]').join(', ');
    } catch {
      intervals = '30, 7, 1';
    }
    setForm({
      document_name: r.document_name,
      category: r.category,
      provider: r.provider || '',
      expiry_date: r.expiry_date,
      renewal_deadline: r.renewal_deadline || r.expiry_date,
      intervalsText: intervals,
      notes: r.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const intervals = form.intervalsText
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n) && n >= 0);

    try {
      const payload = {
        document_name: form.document_name,
        category: form.category,
        provider: form.provider,
        expiry_date: form.expiry_date,
        renewal_deadline: form.renewal_deadline || form.expiry_date,
        reminder_intervals: JSON.stringify(intervals.length ? intervals : [30, 7, 1]),
        notes: form.notes,
      };
      if (editing) {
        await apiFetch(`/api/renewals/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        showToast('Renewal updated');
      } else {
        await apiFetch('/api/renewals', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Renewal added');
      }
      setModalOpen(false);
      await Promise.all([loadRenewals(), refreshBadges()]);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const markRenewed = async (r: any) => {
    await apiFetch(`/api/renewals/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'renewed' }) });
    showToast(`${r.document_name} marked renewed`);
    await Promise.all([loadRenewals(), refreshBadges()]);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/renewals/${deleteTarget.id}`, { method: 'DELETE' });
    showToast('Renewal deleted');
    await Promise.all([loadRenewals(), refreshBadges()]);
  };

  const dateFormat = user?.date_format || 'DD/MM/YYYY';

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative rounded-[20px] overflow-hidden border border-[#E8EEE9] shadow-subtle h-[185px] sm:h-[200px] bg-[#184B3C]">
        <SmartImage
          src="/assets/hero/workspace-hero.jpg"
          alt="Renewals workspace with laptop and organized documents"
          eager
          className="absolute inset-0 w-full h-full object-cover object-right"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#174638] via-[#1C5644]/95 to-[#1C5644]/20" />

        <div className="relative z-10 h-full p-6 sm:p-8 flex items-center justify-between gap-4">
          <div className="max-w-lg">
            <h2 className="text-2xl sm:text-[28px] font-bold text-white tracking-tight">
              Renewals <span className="text-[#8FE3BA]">Manager</span>
            </h2>
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-semibold shadow-subtle">
              <Clock className="w-3.5 h-3.5 text-[#D97706]" />
              <span>Expirations ahead • Keep your life on track</span>
            </div>
            <p className="text-xs sm:text-sm text-white/85 mt-2.5">
              Never miss an insurance, passport, licence, or domain renewal.
            </p>
          </div>

          <button
            onClick={openNew}
            className="self-start inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#25866B]/90 hover:bg-[#25866B] backdrop-blur-md border border-white/25 text-white text-xs font-semibold shadow-subtle transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Renewal
          </button>
        </div>
      </div>

      {loading ? (
        <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading renewals...</div>
      ) : renewals.length === 0 ? (
        <div className="lp-card p-12 text-center">
          <RefreshCw className="w-8 h-8 text-[#77827B]/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-[#202923]">No renewals tracked yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {renewals.map((r) => {
            const days = daysUntil(r.expiry_date);
            let intervals: number[] = [30, 7, 1];
            try {
              intervals = JSON.parse(r.reminder_intervals || '[30,7,1]');
            } catch {
              intervals = [30, 7, 1];
            }
            const isRenewed = r.status === 'renewed';
            return (
              <div key={r.id} className="lp-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-semibold text-[#202923]">{r.document_name}</h3>
                        <DemoBadge isDemo={r.is_demo} />
                      </div>
                      <span className={`lp-badge mt-1.5 ${CAT_PILL[r.category] || 'bg-[#E0F2FE] text-[#0369A1]'}`}>
                        {r.category}
                      </span>
                    </div>
                    {isRenewed ? (
                      <span className="lp-badge bg-[#DFF3E9] text-[#25866B]">Renewed</span>
                    ) : (
                      <span
                        className={`lp-badge ${
                          days !== null && days <= 7
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : days !== null && days <= 30
                            ? 'bg-[#FEF3C7] text-[#B45309]'
                            : 'bg-[#EFF8F2] text-[#25866B]'
                        }`}
                      >
                        {days === null ? '' : days < 0 ? `${Math.abs(days)}d overdue` : `${days}d left`}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-[#77827B]">
                    {r.provider && (
                      <div className="flex items-center gap-1.5">
                        <span>Provider:</span>
                        <span className="text-[#202923] font-medium">{r.provider}</span>
                        <ProviderBadge provider={r.provider} />
                      </div>
                    )}
                    <div>Expiry Date: <span className="text-[#202923] font-medium">{formatDate(r.expiry_date, dateFormat)}</span></div>
                    <div>Deadline: <span className="text-[#202923] font-medium">{formatDate(r.renewal_deadline, dateFormat)}</span></div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <Bell className="w-3.5 h-3.5 text-[#25866B]" />
                      <span>Reminders: {intervals.map((d) => `${d}d`).join(', ')} prior</span>
                    </div>
                  </div>
                  {r.notes && <p className="text-xs text-[#77827B] mt-3 bg-[#F8FAF8] p-2.5 rounded-lg">{r.notes}</p>}
                </div>

                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-[#E8EEE9]">
                  {!isRenewed ? (
                    <button onClick={() => markRenewed(r)} className="text-xs font-medium text-[#25866B] hover:underline flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Renewed
                    </button>
                  ) : (
                    <span className="text-xs text-[#77827B]">Completed</span>
                  )}
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg text-[#77827B] hover:bg-[#EFF8F2]">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeleteTarget(r)} className="p-1.5 rounded-lg text-[#77827B] hover:text-[#DC2626] hover:bg-[#FEF2F2]">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Renewal' : 'Add Renewal'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Document / Service Name *</label>
              <input value={form.document_name} onChange={(e) => setForm({ ...form, document_name: e.target.value })} placeholder="e.g., Vehicle Insurance" className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="lp-input">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Provider</label>
              <input value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="e.g., HDFC ERGO" className="lp-input" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Expiry Date *</label>
              <input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Renewal Deadline</label>
              <input type="date" value={form.renewal_deadline} onChange={(e) => setForm({ ...form, renewal_deadline: e.target.value })} className="lp-input" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reminder Intervals (days before expiry, comma-separated)</label>
            <input value={form.intervalsText} onChange={(e) => setForm({ ...form, intervalsText: e.target.value })} placeholder="30, 7, 1" className="lp-input" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="lp-input" />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">{editing ? 'Save Changes' : 'Add Renewal'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Renewal"
        message={`Delete "${deleteTarget?.document_name}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
