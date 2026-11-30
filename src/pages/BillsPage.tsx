import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Receipt,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Pencil,
  CreditCard,
  Wallet,
  ChevronRight,
  BarChart3,
  Calendar,
  Zap,
  Droplets,
  Wifi,
  Landmark,
  Smartphone,
  Home,
  History,
  Sparkles,
  Send,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { apiFetch, formatCurrency, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, ConfirmDialog, DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

const CATEGORIES = ['Electricity', 'Water', 'Internet', 'Mobile', 'Rent', 'Credit card', 'Other'];

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  upcoming: { label: 'Upcoming', cls: 'bg-[#DBEAFE] text-[#1D4ED8]' },
  due_soon: { label: 'Due Soon', cls: 'bg-[#FEF3C7] text-[#B45309]' },
  overdue: { label: 'Overdue', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  paid: { label: 'Paid', cls: 'bg-[#DFF3E9] text-[#25866B]' },
};

function CategoryIcon({ category }: { category: string }) {
  const map: Record<string, { Icon: any; bg: string; fg: string }> = {
    Electricity: { Icon: Zap, bg: 'bg-[#FEF3C7]', fg: 'text-[#D97706]' },
    Water: { Icon: Droplets, bg: 'bg-[#DBEAFE]', fg: 'text-[#2563EB]' },
    Internet: { Icon: Wifi, bg: 'bg-[#F3E8FF]', fg: 'text-[#7C3AED]' },
    'Credit card': { Icon: Landmark, bg: 'bg-[#DFF3E9]', fg: 'text-[#25866B]' },
    Mobile: { Icon: Smartphone, bg: 'bg-[#E0F2FE]', fg: 'text-[#0284C7]' },
    Rent: { Icon: Home, bg: 'bg-[#FCE7F3]', fg: 'text-[#DB2777]' },
  };
  const cfg = map[category] || { Icon: Receipt, bg: 'bg-[#F1F7F2]', fg: 'text-[#25866B]' };
  const Icon = cfg.Icon;
  return (
    <div className={`w-10 h-10 rounded-full ${cfg.bg} ${cfg.fg} flex items-center justify-center shrink-0`}>
      <Icon className="w-5 h-5" />
    </div>
  );
}

export function BillsPage() {
  const { user, aiMode, refreshBadges, showToast } = useApp();
  const navigate = useNavigate();
  const [aiInput, setAiInput] = useState('');
  const [aiSending, setAiSending] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [bills, setBills] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [tab, setTab] = useState<'bills' | 'history'>('bills');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payMethod, setPayMethod] = useState('UPI');
  const [payRef, setPayRef] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const [form, setForm] = useState({
    name: '',
    provider: '',
    amount: '',
    due_date: '',
    category: 'Electricity',
    reminder_days: 3,
    notes: '',
  });

  const loadData = useCallback(async () => {
    try {
      const [b, p] = await Promise.all([apiFetch<any[]>('/api/bills'), apiFetch<any[]>('/api/payments')]);
      setBills(b);
      setPayments(p);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNew();
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', provider: '', amount: '', due_date: '', category: 'Electricity', reminder_days: 3, notes: '' });
    setModalOpen(true);
  };

  const openEdit = (b: any) => {
    setEditing(b);
    setForm({
      name: b.name,
      provider: b.provider,
      amount: String(b.amount),
      due_date: b.due_date,
      category: b.category,
      reminder_days: b.reminder_days ?? 3,
      notes: b.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.provider.trim() || !form.amount || !form.due_date) {
      showToast('Please fill in all required fields', 'error');
      return;
    }
    try {
      const payload = { ...form, amount: Number(form.amount), reminder_days: Number(form.reminder_days) };
      if (editing) {
        await apiFetch(`/api/bills/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        showToast('Bill updated');
      } else {
        await apiFetch('/api/bills', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Bill added');
      }
      setModalOpen(false);
      await Promise.all([loadData(), refreshBadges()]);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    try {
      await apiFetch(`/api/bills/${payTarget.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ method: payMethod, reference: payRef || undefined }),
      });
      showToast(`Recorded manual payment for ${payTarget.name}`);
      setPayTarget(null);
      setPayRef('');
      await Promise.all([loadData(), refreshBadges()]);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/bills/${deleteTarget.id}`, { method: 'DELETE' });
    showToast('Bill deleted');
    await Promise.all([loadData(), refreshBadges()]);
  };

  const currency = user?.currency || 'INR';
  const dateFormat = user?.date_format || 'DD/MM/YYYY';
  const unpaid = bills.filter((b) => b.status !== 'paid');
  const overdue = bills.filter((b) => b.status === 'overdue');
  const upcomingTotal = unpaid.reduce((s, b) => s + b.amount, 0);
  const overdueTotal = overdue.reduce((s, b) => s + b.amount, 0);
  const monthlySummary = bills.reduce((s, b) => s + b.amount, 0);
  const nextBill = unpaid[0];

  const handleQuickAi = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = aiInput.trim();
    if (!text || aiSending) return;
    setAiSending(true);
    try {
      const convs = await apiFetch<any[]>('/api/conversations');
      let convId = convs[0]?.id;
      if (!convId) {
        const created = await apiFetch<any>('/api/conversations', {
          method: 'POST',
          body: JSON.stringify({ title: text.slice(0, 40) }),
        });
        convId = created.id;
      }
      await apiFetch(`/api/conversations/${convId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });
      setAiInput('');
      navigate('/assistant', { state: { conversationId: convId } });
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setAiSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner + Overlapping Summary Cards */}
      <div className="relative rounded-[20px] overflow-hidden border border-[#E8EEE9] bg-gradient-to-br from-[#F4FAF6] via-white to-[#EFF8F2] shadow-subtle">
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between min-h-[145px]">
          <div className="p-6 pb-16 lg:pb-14 z-10 flex items-start gap-4">
            <div className="w-12 h-12 rounded-[14px] bg-[#DFF3E9] text-[#25866B] flex items-center justify-center shrink-0 border border-[#BCE3CE]">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-[#202923] tracking-tight">Bills &amp; Payments</h2>
              <p className="text-xs sm:text-sm text-[#77827B] mt-0.5">
                Track and manage your bills, reminders, and manual payment records
              </p>
              <div className="w-12 h-0.5 bg-[#25866B] rounded-full mt-2.5" />
            </div>
          </div>

          {/* Right Sunlit Desk Photo */}
          <div className="hidden lg:block relative w-[340px] h-[160px] shrink-0 overflow-hidden">
            <SmartImage
              src="/assets/hero/workspace-hero.jpg"
              alt="Organized workspace"
              eager
              className="w-full h-full object-cover"
            />
            <svg viewBox="0 0 80 160" className="absolute inset-y-0 left-0 h-full w-16 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,0 L48,0 Q14,80 54,160 L0,160 Z" fill="#EFF8F2" />
              <path d="M46,0 Q12,80 52,160 L62,160 Q22,80 56,0 Z" fill="#25866B" opacity="0.75" />
            </svg>
          </div>
        </div>

        {/* 4 Overlapping Summary Cards */}
        <div className="relative -mt-10 px-4 sm:px-6 pb-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 z-10">
          {/* Card 1 */}
          <div className="relative bg-white border border-[#E8EEE9] rounded-[16px] p-4 shadow-subtle overflow-hidden">
            <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#DFF3E9" opacity="0.8" />
              <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#BCE3CE" opacity="0.65" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#25866B] text-white flex items-center justify-center shrink-0">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-[#77827B]">Total Upcoming Bills</div>
                  <div className="text-xl font-bold text-[#202923] mt-0.5">{formatCurrency(upcomingTotal, currency)}</div>
                  <div className="text-[11px] text-[#5B665F]">{unpaid.length} unpaid bill{unpaid.length !== 1 ? 's' : ''}</div>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#EFF8F2] text-[#25866B] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Card 2 */}
          <div className="relative bg-white border border-[#E8EEE9] rounded-[16px] p-4 shadow-subtle overflow-hidden">
            <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#DBEAFE" opacity="0.8" />
              <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#BFDBFE" opacity="0.65" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-[#77827B]">Total Overdue Bills</div>
                  <div className={`text-xl font-bold mt-0.5 ${overdueTotal > 0 ? 'text-[#DC2626]' : 'text-[#202923]'}`}>
                    {formatCurrency(overdueTotal, currency)}
                  </div>
                  <div className="text-[11px] text-[#5B665F]">{overdue.length} overdue</div>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#DBEAFE]/70 text-[#2563EB] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Card 3 */}
          <div className="relative bg-white border border-[#E8EEE9] rounded-[16px] p-4 shadow-subtle overflow-hidden">
            <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#FEF3C7" opacity="0.8" />
              <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#FDE68A" opacity="0.65" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-[#F59E0B] text-white flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-medium text-[#77827B]">Monthly Bill Summary</div>
                  <div className="text-xl font-bold text-[#202923] mt-0.5">{formatCurrency(monthlySummary, currency)}</div>
                  <div className="text-[11px] text-[#5B665F]">{bills.length} total bills tracked</div>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#FEF3C7]/80 text-[#D97706] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Card 4 */}
          <div className="relative bg-white border border-[#E8EEE9] rounded-[16px] p-4 shadow-subtle overflow-hidden">
            <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-12 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#F3E8FF" opacity="0.85" />
              <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#E9D5FF" opacity="0.7" />
            </svg>
            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-[12px] bg-[#9333EA] text-white flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#77827B]">Next Payment Deadline</div>
                  <div className="text-lg font-bold text-[#202923] mt-0.5 truncate">
                    {nextBill ? formatDate(nextBill.due_date, dateFormat) : 'All clear'}
                  </div>
                  <div className="text-[11px] text-[#5B665F] truncate">{nextBill ? nextBill.name : 'No upcoming bills'}</div>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#F3E8FF]/80 text-[#9333EA] flex items-center justify-center shrink-0">
                <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Pill Tabs & Add Bill Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setTab('bills')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              tab === 'bills'
                ? 'bg-[#25866B] text-white shadow-subtle'
                : 'bg-white text-[#77827B] border border-[#E8EEE9] hover:text-[#202923]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            All Bills ({bills.length})
          </button>
          <button
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              tab === 'history'
                ? 'bg-[#25866B] text-white shadow-subtle'
                : 'bg-white text-[#77827B] border border-[#E8EEE9] hover:text-[#202923]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Payment History ({payments.length})
          </button>
        </div>

        <button onClick={openNew} className="lp-btn-primary rounded-full py-2 px-4 text-xs">
          <Plus className="w-4 h-4" /> Add Bill
        </button>
      </div>

      {loading ? (
        <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading bills...</div>
      ) : tab === 'bills' ? (
        <div className="lp-card overflow-hidden">
          {bills.length === 0 ? (
            <div className="p-12 text-center">
              <Receipt className="w-8 h-8 text-[#77827B]/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#202923]">No bills added yet</p>
              <p className="text-xs text-[#77827B] mt-1">Click &quot;Add Bill&quot; to start tracking due dates.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#E8EEE9]">
              {bills.map((b) => {
                const st = STATUS_STYLE[b.status] || STATUS_STYLE.upcoming;
                return (
                  <div key={b.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAF8] transition-colors">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <CategoryIcon category={b.category} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[#202923]">{b.name}</span>
                          <span className={`lp-badge ${st.cls}`}>{st.label}</span>
                          <DemoBadge isDemo={b.is_demo} />
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#77827B] mt-1 flex-wrap">
                          <span>{b.provider}</span>
                          <span>•</span>
                          <span>{b.category}</span>
                          <span>•</span>
                          <span>Due {formatDate(b.due_date, dateFormat)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span className="text-base font-bold text-[#202923]">{formatCurrency(b.amount, currency)}</span>
                      {b.status !== 'paid' && (
                        <button
                          onClick={() => setPayTarget(b)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFF8F2] hover:bg-[#DFF3E9] border border-[#BCE3CE] text-[#25866B] text-xs font-semibold transition-colors"
                        >
                          <CreditCard className="w-3.5 h-3.5" /> Record Payment
                        </button>
                      )}
                      <button onClick={() => openEdit(b)} className="p-1.5 rounded-lg text-[#77827B] hover:bg-[#EFF8F2]">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteTarget(b)} className="p-1.5 rounded-lg text-[#77827B] hover:text-[#DC2626] hover:bg-[#FEF2F2]">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="lp-card overflow-hidden">
          {payments.length === 0 ? (
            <div className="p-12 text-center text-sm text-[#77827B]">No recorded payments yet.</div>
          ) : (
            <div className="divide-y divide-[#E8EEE9]">
              {payments.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#DFF3E9] text-[#25866B] flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-[#202923]">{p.title}</div>
                      <div className="text-xs text-[#77827B]">
                        {p.provider} • {p.method} • Ref: {p.reference || '—'} • {formatDate(p.paid_at, dateFormat)}
                      </div>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-[#202923]">{formatCurrency(p.amount, currency)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom AI Assistant Strip */}
      <div className="relative lp-card p-5 overflow-hidden bg-gradient-to-r from-[#E6F5EC] via-[#F7FCF9] to-[#DFF3E9]">
        <svg viewBox="0 0 900 140" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <path d="M0,140 L0,90 Q220,30 450,100 T900,50 L900,140 Z" fill="#CBEEDB" opacity="0.45" />
        </svg>
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <img
            src="/assets/illustrations/robot-assistant.jpg"
            alt="LifePilot AI Assistant"
            className="w-14 h-14 rounded-2xl object-cover border-2 border-white shrink-0 shadow-subtle hidden sm:block"
          />
          <div className="flex-1 w-full min-w-0">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-[#202923]">Let me handle the little things.</h3>
                  {aiMode === 'demo' && (
                    <span className="lp-badge bg-white text-[#25866B] border border-[#BCE3CE]">Demo Mode</span>
                  )}
                </div>
                <p className="text-xs text-[#5B665F]">Tell me what you need. I&apos;ll organize and manage it for you.</p>
              </div>
              <button
                onClick={() => navigate('/assistant')}
                className="text-xs font-semibold text-[#25866B] hover:underline flex items-center gap-1 self-start md:self-auto"
              >
                Open full assistant <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <form
              onSubmit={handleQuickAi}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-1.5 rounded-full border border-[#E8EEE9] shadow-subtle"
            >
              <div className="flex items-center gap-2 flex-1 px-3">
                <Sparkles className="w-4 h-4 text-[#25866B] shrink-0" />
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="e.g., Remind me to pay my electricity bill on the 5th..."
                  className="w-full py-1.5 text-sm text-[#202923] placeholder:text-[#77827B]/70 focus:outline-none bg-transparent"
                />
              </div>
              <button
                type="submit"
                disabled={aiSending}
                className="inline-flex items-center justify-center gap-2 bg-[#25866B] hover:bg-[#1E6E58] text-white font-semibold text-sm px-5 py-2 rounded-full transition-all shadow-subtle shrink-0"
              >
                {aiSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{aiSending ? 'Processing...' : 'Ask LifePilot'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Bill' : 'Add Bill'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Bill Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Electricity Bill" className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Provider *</label>
              <input value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="e.g., BESCOM" className="lp-input" required />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Amount ({currency}) *</label>
              <input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Due Date *</label>
              <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="lp-input">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Remind Days Before Due</label>
            <input type="number" min={0} max={30} value={form.reminder_days} onChange={(e) => setForm({ ...form, reminder_days: Number(e.target.value) })} className="lp-input" />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">{editing ? 'Save Changes' : 'Add Bill'}</button>
          </div>
        </form>
      </Modal>

      {/* Manual Payment Modal */}
      <Modal
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title="Record Manual Payment"
        subtitle="Confirm that you have paid this bill externally"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="p-3.5 rounded-[12px] bg-[#EFF8F2] border border-[#BCE3CE] text-xs text-[#202923] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#25866B] shrink-0 mt-0.5" />
            <span>
              LifePilot AI does not execute external bank transfers automatically. Confirming below records your manual payment for{' '}
              <strong>{payTarget?.name}</strong> ({formatCurrency(payTarget?.amount || 0, currency)}).
            </span>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Payment Method</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="lp-input">
              <option value="UPI">UPI</option>
              <option value="Credit Card">Credit Card</option>
              <option value="Net Banking">Net Banking</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Transaction Reference (optional)</label>
            <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g., UPI-928374" className="lp-input" />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setPayTarget(null)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">Confirm &amp; Record Payment</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Bill"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
