import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Plus, Repeat, Pencil, Trash2, Archive, ShieldAlert, Wallet, Calendar, Bell, ChevronRight } from 'lucide-react';
import { apiFetch, formatCurrency, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, ConfirmDialog, DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

const CATEGORIES = ['Streaming', 'Software', 'Memberships', 'Cloud storage', 'Other'];

function ServiceEmblem({ name, category }: { name: string; category: string }) {
  const lower = (name || '').toLowerCase();
  if (lower.includes('netflix')) {
    return (
      <div className="w-11 h-11 rounded-[12px] bg-[#FEF2F2] flex items-center justify-center shrink-0 border border-[#FECACA] shadow-subtle">
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none">
          <path d="M6 3H9.5V21H6V3Z" fill="#B91C1C" />
          <path d="M14.5 3H18V21H14.5V3Z" fill="#B91C1C" />
          <path d="M6 3H9.6L18 21H14.4L6 3Z" fill="#EF4444" />
        </svg>
      </div>
    );
  }
  if (lower.includes('notion')) {
    return (
      <div className="w-11 h-11 rounded-[12px] bg-white flex items-center justify-center shrink-0 border border-[#E8EEE9] shadow-subtle">
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none">
          <path d="M4.5 5.5L15.5 4.2L19.5 6.8V18.5L8.5 19.8L4.5 17.2V5.5Z" fill="#FFFFFF" stroke="#202923" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M8.5 9V16M8.5 9L14.5 15.5M14.5 8.5V15.5" stroke="#202923" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }
  if (lower.includes('google')) {
    return (
      <div className="w-11 h-11 rounded-[12px] bg-white flex items-center justify-center shrink-0 border border-[#E8EEE9] shadow-subtle">
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none">
          <path d="M13.5 4V19.5" stroke="#3B82F6" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M8.2 8.2L13.5 4" stroke="#EF4444" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M8.2 8.2V12.5" stroke="#F59E0B" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M8.2 12.5V16.5" stroke="#22C55E" strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  if (lower.includes('act') || lower.includes('fiber')) {
    return (
      <div className="w-11 h-11 rounded-[12px] bg-[#FFF1F2] flex items-center justify-center shrink-0 border border-[#FECDD3] shadow-subtle">
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none">
          <path d="M12 4L19 19H15.2L12 11.8L8.8 19H5L12 4Z" fill="#E11D48" />
          <path d="M9.5 15.5H14.5" stroke="#E11D48" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  if (lower.includes('cult')) {
    return (
      <div className="w-11 h-11 rounded-[12px] bg-[#FEF3C7] flex items-center justify-center shrink-0 border border-[#FDE68A] shadow-subtle">
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none">
          <circle cx="12" cy="5.5" r="2" fill="#202923" />
          <path d="M7.5 10L12 8.5L16.5 10M12 8.5V14M12 14L8.5 19M12 14L15.5 19" stroke="#202923" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }
  const letter = (name || category || 'S').charAt(0).toUpperCase();
  return (
    <div className="w-11 h-11 rounded-[12px] bg-[#EFF8F2] text-[#25866B] font-bold text-base flex items-center justify-center shrink-0 border border-[#BCE3CE] shadow-subtle">
      {letter}
    </div>
  );
}

export function SubscriptionsPage() {
  const { user, refreshBadges, showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [subs, setSubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [form, setForm] = useState({
    service_name: '',
    category: 'Streaming',
    amount: '',
    billing_frequency: 'monthly',
    next_billing_date: '',
    reminder_days: 3,
    notes: '',
  });

  const loadSubs = useCallback(async () => {
    try {
      setSubs(await apiFetch<any[]>('/api/subscriptions'));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSubs();
  }, [loadSubs]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNew();
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const openNew = () => {
    setEditing(null);
    setForm({ service_name: '', category: 'Streaming', amount: '', billing_frequency: 'monthly', next_billing_date: '', reminder_days: 3, notes: '' });
    setModalOpen(true);
  };

  const openEdit = (s: any) => {
    setEditing(s);
    setForm({
      service_name: s.service_name,
      category: s.category,
      amount: String(s.amount),
      billing_frequency: s.billing_frequency,
      next_billing_date: s.next_billing_date,
      reminder_days: s.reminder_days ?? 3,
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form, amount: Number(form.amount), reminder_days: Number(form.reminder_days) };
      if (editing) {
        await apiFetch(`/api/subscriptions/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        showToast('Subscription updated');
      } else {
        await apiFetch('/api/subscriptions', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Subscription added');
      }
      setModalOpen(false);
      loadSubs();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const requestCancellation = async (s: any) => {
    try {
      await apiFetch('/api/approvals', {
        method: 'POST',
        body: JSON.stringify({
          action_type: 'cancel_subscription',
          title: `Cancel ${s.service_name} Subscription`,
          description: `Archive ${s.service_name} (${formatCurrency(s.amount, user?.currency)}/${s.billing_frequency}).`,
          estimated_amount: s.amount,
          reason: 'Cancellation requires explicit user approval before archiving.',
          payload: { subscriptionId: s.id, serviceName: s.service_name },
        }),
      });
      showToast('Cancellation approval request created');
      await refreshBadges();
      navigate('/approvals');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/subscriptions/${deleteTarget.id}`, { method: 'DELETE' });
    showToast('Subscription deleted');
    loadSubs();
  };

  const currency = user?.currency || 'INR';
  const dateFormat = user?.date_format || 'DD/MM/YYYY';
  const active = subs.filter((s) => s.status === 'active');
  const monthlyCost = active.reduce((sum, s) => sum + (s.billing_frequency === 'yearly' ? s.amount / 12 : s.amount), 0);
  const annualCost = monthlyCost * 12;

  return (
    <div className="space-y-6">
      {/* Hero Banner + 4 Overlapping Summary Cards */}
      <div className="relative rounded-[20px] overflow-hidden border border-[#E8EEE9] bg-white shadow-subtle">
        <div className="relative grid grid-cols-1 lg:grid-cols-12 lg:h-[165px]">
          {/* Left Emerald-Sage Gradient Banner */}
          <div className="lg:col-span-8 relative p-6 pb-14 lg:pb-12 flex flex-col justify-center bg-gradient-to-r from-[#1F5E4B] via-[#2B7A62] to-[#A7DFC6]">
            <svg viewBox="0 0 600 180" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
              <path d="M0,180 L0,115 Q160,55 320,120 T600,60 L600,180 Z" fill="#FFFFFF" opacity="0.1" />
              <path d="M120,180 Q260,80 420,130 T600,30 L600,180 Z" fill="#DFF3E9" opacity="0.2" />
            </svg>
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Subscriptions</h2>
                <p className="text-xs sm:text-sm text-white/85 mt-1">Monitor recurring costs and renewal dates</p>
              </div>
              <button
                onClick={openNew}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-[#EFF8F2] text-[#25866B] text-xs font-semibold shadow-subtle self-start sm:self-auto transition-colors"
              >
                <Plus className="w-4 h-4" /> Add Subscription
              </button>
            </div>
          </div>

          {/* Right Sunlit Workspace Photo */}
          <div className="hidden lg:block lg:col-span-4 relative h-[165px] overflow-hidden bg-[#DFF3E9]">
            <SmartImage
              src="/assets/hero/workspace-hero.jpg"
              alt="Subscriptions workspace"
              eager
              className="w-full h-full object-cover"
            />
            <svg viewBox="0 0 80 165" className="absolute inset-y-0 left-0 h-full w-14 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,0 L46,0 Q12,82 52,165 L0,165 Z" fill="#A7DFC6" />
              <path d="M44,0 Q10,82 50,165 L60,165 Q20,82 54,0 Z" fill="#25866B" opacity="0.8" />
            </svg>
          </div>
        </div>

        {/* 4 Overlapping Summary Cards */}
        <div className="relative -mt-10 px-4 sm:px-6 pb-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 z-10">
          {/* Monthly Cost */}
          <div className="relative bg-white border border-[#E8EEE9] rounded-[16px] p-4 shadow-subtle overflow-hidden">
            <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#DFF3E9" opacity="0.8" />
              <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#BCE3CE" opacity="0.65" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#25866B] text-white flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-[#77827B]">Monthly Cost</div>
                  <div className="text-xl font-bold text-[#202923] mt-0.5">{formatCurrency(Math.round(monthlyCost), currency)}</div>
                  <div className="text-[11px] text-[#5B665F]">Normalized monthly spend</div>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#EFF8F2] text-[#25866B] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Annual Estimated Cost */}
          <div className="relative bg-white border border-[#E8EEE9] rounded-[16px] p-4 shadow-subtle overflow-hidden">
            <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#DBEAFE" opacity="0.8" />
              <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#BFDBFE" opacity="0.65" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-[#77827B]">Annual Estimated Cost</div>
                  <div className="text-xl font-bold text-[#202923] mt-0.5">{formatCurrency(Math.round(annualCost), currency)}</div>
                  <div className="text-[11px] text-[#5B665F]">Projected 12-month total</div>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#DBEAFE]/70 text-[#2563EB] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Active Subscriptions */}
          <div className="relative bg-white border border-[#E8EEE9] rounded-[16px] p-4 shadow-subtle overflow-hidden">
            <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#FEF3C7" opacity="0.8" />
              <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#FDE68A" opacity="0.65" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#F59E0B] text-white flex items-center justify-center shrink-0">
                  <Repeat className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-[#77827B]">Active Subscriptions</div>
                  <div className="text-xl font-bold text-[#202923] mt-0.5">{active.length}</div>
                  <div className="text-[11px] text-[#5B665F]">{subs.length - active.length} archived</div>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#FEF3C7]/80 text-[#D97706] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Next Renewal */}
          <div className="relative bg-white border border-[#E8EEE9] rounded-[16px] p-4 shadow-subtle overflow-hidden">
            <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#F3E8FF" opacity="0.85" />
              <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#E9D5FF" opacity="0.7" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-[12px] bg-[#9333EA] text-white flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#77827B]">Next Renewal</div>
                  <div className="text-base font-bold text-[#202923] mt-0.5 truncate">
                    {active[0] ? active[0].service_name : 'None'}
                  </div>
                  <div className="text-[11px] text-[#5B665F]">
                    {active[0] ? formatDate(active[0].next_billing_date, dateFormat) : 'No active renewals'}
                  </div>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#F3E8FF]/80 text-[#9333EA] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading subscriptions...</div>
      ) : subs.length === 0 ? (
        <div className="lp-card p-12 text-center">
          <Repeat className="w-8 h-8 text-[#77827B]/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-[#202923]">No subscriptions tracked</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {subs.map((s) => (
            <div key={s.id} className={`lp-card p-5 flex flex-col justify-between ${s.status === 'archived' ? 'opacity-80' : ''}`}>
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <ServiceEmblem name={s.service_name} category={s.category} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-[#202923] truncate">{s.service_name}</h3>
                        <DemoBadge isDemo={s.is_demo} />
                      </div>
                      <span className="lp-badge bg-[#EFF8F2] text-[#25866B] mt-1">{s.category}</span>
                    </div>
                  </div>
                  <span
                    className={`lp-badge capitalize shrink-0 ${
                      s.status === 'active' ? 'bg-[#DFF3E9] text-[#25866B]' : 'bg-[#FEF3C7] text-[#B45309]'
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
                <div className="mt-4">
                  <div className="text-2xl font-bold text-[#202923]">
                    {formatCurrency(s.amount, currency)}
                    <span className="text-xs font-normal text-[#77827B]"> / {s.billing_frequency}</span>
                  </div>
                  <div className="text-xs text-[#77827B] mt-1">
                    Next billing: {formatDate(s.next_billing_date, dateFormat)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 mt-5 pt-3 border-t border-[#E8EEE9]">
                {s.status === 'active' ? (
                  <button
                    onClick={() => requestCancellation(s)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold transition-colors"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> Request Cancel
                  </button>
                ) : (
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/subscriptions/${s.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'active' }) });
                      loadSubs();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#EFF8F2] hover:bg-[#DFF3E9] border border-[#BCE3CE] text-[#25866B] text-xs font-semibold transition-colors"
                  >
                    <Archive className="w-3.5 h-3.5" /> Restore
                  </button>
                )}
                <div className="flex items-center gap-1">
                  <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg text-[#77827B] hover:bg-[#EFF8F2]">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => setDeleteTarget(s)} className="p-1.5 rounded-lg text-[#77827B] hover:text-[#DC2626] hover:bg-[#FEF2F2]">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Subscription' : 'Add Subscription'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Service Name *</label>
              <input value={form.service_name} onChange={(e) => setForm({ ...form, service_name: e.target.value })} placeholder="e.g., Spotify" className="lp-input" required />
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
              <label className="block text-xs font-medium mb-1">Amount ({currency}) *</label>
              <input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Frequency</label>
              <select value={form.billing_frequency} onChange={(e) => setForm({ ...form, billing_frequency: e.target.value })} className="lp-input">
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Next Billing Date *</label>
              <input type="date" value={form.next_billing_date} onChange={(e) => setForm({ ...form, next_billing_date: e.target.value })} className="lp-input" required />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">{editing ? 'Save Changes' : 'Add Subscription'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Subscription"
        message={`Delete "${deleteTarget?.service_name}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
