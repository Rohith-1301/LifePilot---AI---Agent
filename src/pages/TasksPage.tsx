import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  List,
  Calendar as CalendarIcon,
  Columns3,
  CheckCircle2,
  Circle,
  Pencil,
  Trash2,
  Clock,
  ChevronLeft,
  ChevronRight,
  ChevronRight as ChevronSm,
  CheckSquare,
  Timer,
  ShieldAlert,
} from 'lucide-react';
import { apiFetch, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, ConfirmDialog, DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

const CATEGORY_COLORS: Record<string, string> = {
  Bills: 'bg-[#FEF3C7] text-[#B45309]',
  Renewals: 'bg-[#DBEAFE] text-[#1D4ED8]',
  Groceries: 'bg-[#DFF3E9] text-[#25866B]',
  Forms: 'bg-[#FCE7F3] text-[#BE185D]',
  Bookings: 'bg-[#F3E8FF] text-[#7E22CE]',
  Travel: 'bg-[#CCFBF1] text-[#0F766E]',
  Subscriptions: 'bg-[#E0E7FF] text-[#4338CA]',
  General: 'bg-[#F1F7F2] text-[#202923]',
};

const STATUSES = [
  { key: 'todo', label: 'To Do', badge: 'bg-[#F1F7F2] text-[#202923]' },
  { key: 'in_progress', label: 'In Progress', badge: 'bg-[#E0F2FE] text-[#0369A1]' },
  { key: 'waiting_approval', label: 'Waiting for Approval', badge: 'bg-[#FEF3C7] text-[#B45309]' },
  { key: 'completed', label: 'Completed', badge: 'bg-[#DFF3E9] text-[#25866B]' },
];

const CATEGORIES = ['General', 'Bills', 'Subscriptions', 'Renewals', 'Forms', 'Bookings', 'Travel', 'Groceries'];

export function TasksPage() {
  const { user, refreshBadges, showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'calendar' | 'kanban'>('list');

  // Filters
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDue, setFilterDue] = useState('all');

  // Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    due_date: '',
    priority: 'medium',
    category: 'General',
    status: 'todo',
    notes: '',
  });

  const loadTasks = useCallback(async () => {
    try {
      const res = await apiFetch<any[]>('/api/tasks');
      setTasks(res);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNew();
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const openNew = () => {
    setEditing(null);
    setForm({ title: '', description: '', due_date: '', priority: 'medium', category: 'General', status: 'todo', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (task: any) => {
    setEditing(task);
    setForm({
      title: task.title || '',
      description: task.description || '',
      due_date: task.due_date || '',
      priority: task.priority || 'medium',
      category: task.category || 'General',
      status: task.status || 'todo',
      notes: task.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showToast('Please enter a task title', 'error');
      return;
    }
    try {
      if (editing) {
        await apiFetch(`/api/tasks/${editing.id}`, { method: 'PATCH', body: JSON.stringify(form) });
        showToast('Task updated');
      } else {
        await apiFetch('/api/tasks', { method: 'POST', body: JSON.stringify(form) });
        showToast('Task created');
      }
      setModalOpen(false);
      await Promise.all([loadTasks(), refreshBadges()]);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const updateStatus = async (task: any, status: string) => {
    try {
      await apiFetch(`/api/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      showToast(`Moved to ${STATUSES.find((s) => s.key === status)?.label || status}`);
      await Promise.all([loadTasks(), refreshBadges()]);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/tasks/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Task deleted');
      await Promise.all([loadTasks(), refreshBadges()]);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const filtered = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const weekEnd = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    return tasks.filter((t) => {
      if (search && !t.title.toLowerCase().includes(search.toLowerCase()) && !t.category.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
      if (filterCategory !== 'all' && t.category !== filterCategory) return false;
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      if (filterDue === 'today' && t.due_date !== today) return false;
      if (filterDue === 'week' && (!t.due_date || t.due_date > weekEnd)) return false;
      if (filterDue === 'overdue' && (!t.due_date || t.due_date >= today || t.status === 'completed')) return false;
      return true;
    });
  }, [tasks, search, filterPriority, filterCategory, filterStatus, filterDue]);

  const dateFormat = user?.date_format || 'DD/MM/YYYY';

  // Calendar grid helpers
  const calDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ dateStr: null, dayNum: null });
    for (let d = 1; d <= totalDays; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateStr: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calMonth]);

  const todoCount = tasks.filter((t) => t.status === 'todo').length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const approvalCount = tasks.filter((t) => t.status === 'waiting_approval').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="space-y-6">
      {/* Hero Banner + 4 Pastel-Wave Summary Cards */}
      <div className="relative rounded-[20px] overflow-hidden border border-[#E8EEE9] bg-white shadow-subtle">
        <div className="relative grid grid-cols-1 lg:grid-cols-12 lg:h-[160px]">
          <div className="lg:col-span-8 relative p-6 pb-14 lg:pb-12 flex flex-col justify-center bg-gradient-to-r from-[#1F5E4B] via-[#2B7A62] to-[#A7DFC6]">
            <svg viewBox="0 0 600 160" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
              <path d="M0,160 L0,105 Q160,45 320,110 T600,50 L600,160 Z" fill="#FFFFFF" opacity="0.1" />
            </svg>
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">My Tasks</h2>
                <p className="text-xs sm:text-sm text-white/85 mt-1">Manage, schedule, and track your life admin tasks</p>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="inline-flex bg-white/95 backdrop-blur-sm border border-[#E8EEE9] rounded-[12px] p-1 shadow-subtle">
                  {[
                    { id: 'list', icon: List, label: 'List' },
                    { id: 'kanban', icon: Columns3, label: 'Kanban' },
                    { id: 'calendar', icon: CalendarIcon, label: 'Calendar' },
                  ].map((v) => {
                    const Icon = v.icon;
                    return (
                      <button
                        key={v.id}
                        onClick={() => setView(v.id as any)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs font-semibold transition-colors ${
                          view === v.id ? 'bg-[#25866B] text-white' : 'text-[#77827B] hover:text-[#202923]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{v.label}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={openNew}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-[#EFF8F2] text-[#25866B] text-xs font-semibold shadow-subtle transition-colors"
                >
                  <Plus className="w-4 h-4" /> Add Task
                </button>
              </div>
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-4 relative h-[160px] overflow-hidden bg-[#DFF3E9]">
            <SmartImage
              src="/assets/hero/workspace-hero.jpg"
              alt="Tasks workspace"
              eager
              className="w-full h-full object-cover"
            />
            <svg viewBox="0 0 80 160" className="absolute inset-y-0 left-0 h-full w-14 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,0 L46,0 Q12,80 52,160 L0,160 Z" fill="#A7DFC6" />
              <path d="M44,0 Q10,80 50,160 L60,160 Q20,80 54,0 Z" fill="#25866B" opacity="0.8" />
            </svg>
          </div>
        </div>

        {/* 4 Overlapping Summary Cards */}
        <div className="relative -mt-10 px-4 sm:px-6 pb-5 grid grid-cols-2 xl:grid-cols-4 gap-3.5 z-10">
          {[
            { label: 'To Do', count: todoCount, status: 'todo', bg: '#DFF3E9', wave: '#BCE3CE', iconBg: 'bg-[#25866B]', chevronBg: 'bg-[#EFF8F2] text-[#25866B]', Icon: CheckSquare },
            { label: 'In Progress', count: inProgressCount, status: 'in_progress', bg: '#DBEAFE', wave: '#BFDBFE', iconBg: 'bg-[#2563EB]', chevronBg: 'bg-[#DBEAFE]/70 text-[#2563EB]', Icon: Timer },
            { label: 'Waiting Approval', count: approvalCount, status: 'waiting_approval', bg: '#FEF3C7', wave: '#FDE68A', iconBg: 'bg-[#F59E0B]', chevronBg: 'bg-[#FEF3C7]/80 text-[#D97706]', Icon: ShieldAlert },
            { label: 'Completed', count: completedCount, status: 'completed', bg: '#F3E8FF', wave: '#E9D5FF', iconBg: 'bg-[#9333EA]', chevronBg: 'bg-[#F3E8FF]/80 text-[#9333EA]', Icon: CheckCircle2 },
          ].map((c) => {
            const Icon = c.Icon;
            return (
              <div
                key={c.status}
                onClick={() => setFilterStatus(filterStatus === c.status ? 'all' : c.status)}
                className={`relative bg-white border rounded-[16px] p-4 shadow-subtle overflow-hidden cursor-pointer transition-all ${
                  filterStatus === c.status ? 'border-[#25866B] ring-1 ring-[#25866B]/20' : 'border-[#E8EEE9]'
                }`}
              >
                <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-11 pointer-events-none" preserveAspectRatio="none">
                  <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill={c.bg} opacity="0.8" />
                  <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill={c.wave} opacity="0.65" />
                </svg>
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-[12px] ${c.iconBg} text-white flex items-center justify-center shrink-0`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-[#77827B]">{c.label}</div>
                      <div className="text-xl font-bold text-[#202923]">{c.count}</div>
                    </div>
                  </div>
                  <span className={`w-6 h-6 rounded-full ${c.chevronBg} flex items-center justify-center shrink-0`}>
                    <ChevronSm className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="lp-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#77827B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="lp-input pl-9 py-2 text-xs"
          />
        </div>
        <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} className="lp-input py-2 text-xs">
          <option value="all">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>
        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="lp-input py-2 text-xs">
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="lp-input py-2 text-xs">
          <option value="all">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
        <select value={filterDue} onChange={(e) => setFilterDue(e.target.value)} className="lp-input py-2 text-xs">
          <option value="all">Any Due Date</option>
          <option value="today">Due Today</option>
          <option value="week">Due Within 7 Days</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>

      {/* Content Views */}
      {loading ? (
        <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading tasks...</div>
      ) : view === 'list' ? (
        <div className="lp-card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-12 text-center">
              <img
                src="/assets/illustrations/empty-tasks.svg"
                alt="No matching tasks"
                className="w-24 h-24 mx-auto mb-3 object-contain"
              />
              <p className="text-sm font-medium text-[#202923]">No tasks match your filters</p>
              <p className="text-xs text-[#77827B] mt-1">Try clearing filters or create a new task.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#E8EEE9]">
              {filtered.map((t) => {
                const isDone = t.status === 'completed';
                const statusInfo = STATUSES.find((s) => s.key === t.status) || STATUSES[0];
                return (
                  <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAF8] transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={() => updateStatus(t, isDone ? 'todo' : 'completed')}
                        className="mt-0.5 text-[#77827B] hover:text-[#25866B] shrink-0"
                      >
                        {isDone ? <CheckCircle2 className="w-5 h-5 text-[#25866B]" /> : <Circle className="w-5 h-5" />}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-sm font-medium ${isDone ? 'text-[#77827B]' : 'text-[#202923]'}`}>
                            {t.title}
                          </span>
                          <DemoBadge isDemo={t.is_demo} />
                        </div>
                        {t.description && <p className="text-xs text-[#77827B] mt-0.5 line-clamp-1">{t.description}</p>}
                        <div className="flex items-center gap-2.5 mt-1.5 text-xs text-[#77827B] flex-wrap">
                          <span className={`lp-badge ${CATEGORY_COLORS[t.category] || CATEGORY_COLORS.General}`}>{t.category}</span>
                          {t.due_date && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {formatDate(t.due_date, dateFormat)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <span className={`lp-badge ${statusInfo.badge}`}>{statusInfo.label}</span>
                      <span
                        className={`lp-badge capitalize ${
                          t.priority === 'high'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : t.priority === 'medium'
                            ? 'bg-[#FEF3C7] text-[#B45309]'
                            : 'bg-[#F1F7F2] text-[#77827B]'
                        }`}
                      >
                        {t.priority}
                      </span>
                      <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg text-[#77827B] hover:text-[#202923] hover:bg-[#EFF8F2]">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteTarget(t)} className="p-1.5 rounded-lg text-[#77827B] hover:text-[#DC2626] hover:bg-[#FEF2F2]">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : view === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUSES.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.key);
            return (
              <div key={col.key} className="lp-card p-4 bg-[#F8FAF8]/60 flex flex-col min-h-[360px]">
                <div className="flex items-center justify-between mb-3">
                  <span className={`lp-badge ${col.badge}`}>{col.label}</span>
                  <span className="text-xs font-semibold text-[#77827B]">{colTasks.length}</span>
                </div>
                <div className="space-y-2.5 flex-1">
                  {colTasks.map((t) => (
                    <div key={t.id} className="bg-white border border-[#E8EEE9] rounded-[12px] p-3.5 shadow-subtle">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-[#202923]">{t.title}</span>
                        <button onClick={() => openEdit(t)} className="text-[#77827B] hover:text-[#202923] shrink-0">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#77827B] mt-2">
                        <span>{t.category}</span>
                        {t.due_date && <span>{formatDate(t.due_date, dateFormat)}</span>}
                      </div>
                      <div className="mt-2.5 pt-2 border-t border-[#E8EEE9] flex items-center justify-between gap-1">
                        <select
                          value={t.status}
                          onChange={(e) => updateStatus(t, e.target.value)}
                          className="text-[11px] bg-[#F8FAF8] border border-[#E8EEE9] rounded-lg px-2 py-1 text-[#202923]"
                        >
                          {STATUSES.map((s) => (
                            <option key={s.key} value={s.key}>{s.label}</option>
                          ))}
                        </select>
                        <DemoBadge isDemo={t.is_demo} />
                      </div>
                    </div>
                  ))}
                  {colTasks.length === 0 && (
                    <div className="text-xs text-[#77827B] text-center py-8 border border-dashed border-[#E8EEE9] rounded-[12px]">
                      No tasks
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="lp-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#202923]">
              {calMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                className="p-2 rounded-[10px] border border-[#E8EEE9] hover:bg-[#F1F7F2]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                className="p-2 rounded-[10px] border border-[#E8EEE9] hover:bg-[#F1F7F2]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-[#77827B] mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calDays.map((cell, idx) => {
              const dayTasks = cell.dateStr ? filtered.filter((t) => t.due_date === cell.dateStr) : [];
              return (
                <div
                  key={idx}
                  className={`min-h-[86px] p-1.5 rounded-[10px] border ${
                    cell.dateStr ? 'bg-white border-[#E8EEE9]' : 'bg-[#F8FAF8]/50 border-transparent'
                  }`}
                >
                  {cell.dayNum && (
                    <>
                      <div className="text-xs font-medium text-[#77827B] mb-1">{cell.dayNum}</div>
                      <div className="space-y-1">
                        {dayTasks.slice(0, 2).map((t) => (
                          <div
                            key={t.id}
                            onClick={() => openEdit(t)}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-[#EFF8F2] text-[#25866B] font-medium truncate cursor-pointer"
                            title={t.title}
                          >
                            {t.title}
                          </div>
                        ))}
                        {dayTasks.length > 2 && (
                          <div className="text-[10px] text-[#77827B]">+{dayTasks.length - 2} more</div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : 'Create Task'}
        subtitle="Tasks are saved to your personal database"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#202923] mb-1">Task Title *</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Renew vehicle insurance"
              className="lp-input"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#202923] mb-1">Due Date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="lp-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202923] mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="lp-input">
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#202923] mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="lp-input">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202923] mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="lp-input">
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#202923] mb-1">Description / Notes</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional details..."
              className="lp-input"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lp-btn-outline">
              Cancel
            </button>
            <button type="submit" className="lp-btn-primary">
              {editing ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Task"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
