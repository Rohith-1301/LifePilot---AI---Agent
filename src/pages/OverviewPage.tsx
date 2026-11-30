import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  Receipt,
  RefreshCw,
  PiggyBank,
  Sparkles,
  Send,
  CheckCircle2,
  Circle,
  ArrowRight,
  Clock,
  ShieldAlert,
  Loader2,
  Sun,
  Star,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiFetch, formatCurrency, formatDate, daysUntil } from '../lib/api';
import { useApp } from '../context/AppContext';
import { DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

const SUGGESTED_PROMPTS = [
  'Organize my upcoming bills.',
  'Check my renewals.',
  'Help me plan a 3-day trip to Bangalore.',
  'Create a weekly grocery list for two people.',
];

const CATEGORY_BADGE: Record<string, string> = {
  Bill: 'bg-[#FEF3C7] text-[#B45309]',
  Renewal: 'bg-[#E0F2FE] text-[#0369A1]',
  Booking: 'bg-[#EDE9FE] text-[#6D28D9]',
  Form: 'bg-[#FCE7F3] text-[#BE185D]',
  Task: 'bg-[#EFF8F2] text-[#25866B]',
};

export function OverviewPage() {
  const { user, aiMode, refreshBadges, showToast } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [aiInput, setAiInput] = useState('');
  const [aiSending, setAiSending] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiFetch('/api/dashboard');
      setData(res);
    } catch (e: any) {
      showToast(e.message || 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const toggleTaskComplete = async (task: any) => {
    try {
      const nextStatus = task.status === 'completed' ? 'todo' : 'completed';
      await apiFetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast(nextStatus === 'completed' ? 'Task marked completed' : 'Task reopened');
      await Promise.all([loadDashboard(), refreshBadges()]);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleQuickAiSubmit = async (promptText?: string) => {
    const text = (promptText ?? aiInput).trim();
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
    } catch (e: any) {
      showToast(e.message || 'AI request failed', 'error');
    } finally {
      setAiSending(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-16 bg-white rounded-[16px] border border-[#E8EEE9]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white rounded-[16px] border border-[#E8EEE9]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 bg-white rounded-[16px] border border-[#E8EEE9]" />
          <div className="h-80 bg-white rounded-[16px] border border-[#E8EEE9]" />
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const currency = user?.currency || 'INR';
  const dateFormat = user?.date_format || 'DD/MM/YYYY';

  return (
    <div className="space-y-6">
      {/* Visual Hero Card */}
      <div className="relative rounded-[20px] overflow-hidden border border-[#E8EEE9] bg-white shadow-card">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[245px]">
          {/* Left Content with Sweeping Mint/Green Wave */}
          <div className="lg:col-span-7 relative p-6 sm:p-8 flex flex-col justify-center gap-3.5 bg-gradient-to-br from-[#F2FAF5] via-white to-[#E6F5EC]">
            {/* Bold sweeping green ribbon & soft botanical curves */}
            <svg
              viewBox="0 0 600 260"
              className="absolute inset-0 w-full h-full pointer-events-none"
              preserveAspectRatio="none"
            >
              <path
                d="M0,260 L0,185 Q110,255 240,220 T520,110 L600,0 L600,260 Z"
                fill="#DFF3E9"
                opacity="0.55"
              />
              <path
                d="M0,260 L0,215 Q130,275 290,235 T565,80 L600,0 L600,35 Q540,145 330,248 Q160,285 0,260 Z"
                fill="#25866B"
                opacity="0.85"
              />
              <path
                d="M0,260 Q70,215 165,260 Z"
                fill="#4D9E7A"
                opacity="0.7"
              />
            </svg>

            <div className="relative z-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EFF8F2] text-[#25866B] border border-[#BCE3CE] mb-3 shadow-subtle">
                <Star className="w-3.5 h-3.5 fill-[#25866B]" />
                Personal Life Admin
              </span>
              <h2 className="text-2xl sm:text-[30px] font-bold tracking-tight text-[#202923] leading-tight">
                Good morning{user?.name ? `, ` : ''}
                {user?.name && <span className="text-[#25866B]">{user.name}!</span>}
                {!user?.name && '!'}
                <Sun className="inline-block w-6 h-6 text-[#F59E0B] ml-2 -mt-1" />
                <br />
                Let&apos;s make your day easier.
              </h2>
              <p className="text-sm text-[#5B665F] mt-2">
                Here&apos;s everything you need to take care of today.
              </p>
            </div>

            {stats.pendingApprovalsCount > 0 && (
              <div className="relative z-10 pt-1">
                <button
                  onClick={() => navigate('/approvals')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#F59E0B]/40 text-[#92400E] text-xs font-semibold transition-colors shadow-subtle"
                >
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
                  <span>
                    {stats.pendingApprovalsCount} pending approval{stats.pendingApprovalsCount > 1 ? 's' : ''} awaiting your review
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Right Full-Bleed Sunlit Workspace Photo with Curved Organic Edge */}
          <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-full overflow-hidden bg-[#E6F5EC]">
            <SmartImage
              src="/assets/hero/workspace-hero.jpg"
              alt="Sunlit minimalist workspace with laptop, notebook, and sage-green indoor plant"
              eager
              className="w-full h-full object-cover"
            />
            <svg
              viewBox="0 0 80 260"
              className="hidden lg:block absolute inset-y-0 left-0 h-full w-16 pointer-events-none"
              preserveAspectRatio="none"
            >
              <path d="M0,0 L48,0 Q12,130 56,260 L0,260 Z" fill="#E8F6EE" />
              <path d="M46,0 Q10,130 54,260 L64,260 Q20,130 56,0 Z" fill="#25866B" opacity="0.85" />
            </svg>
          </div>
        </div>
      </div>

      {/* A. Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Pending Tasks */}
        <div
          onClick={() => navigate('/tasks')}
          className="relative lp-card-hover p-5 cursor-pointer overflow-hidden"
        >
          <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-14 pointer-events-none" preserveAspectRatio="none">
            <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#DFF3E9" opacity="0.75" />
            <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#BCE3CE" opacity="0.6" />
          </svg>
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-[12px] bg-[#DFF3E9] text-[#25866B] flex items-center justify-center shrink-0">
                <CheckSquare className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-[#77827B]">Pending Tasks</div>
                <div className="text-2xl font-bold text-[#202923] leading-tight mt-0.5">{stats.pendingTasksCount ?? 0}</div>
              </div>
            </div>
            <span className="w-7 h-7 rounded-full bg-[#EFF8F2] text-[#25866B] flex items-center justify-center shrink-0">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="relative z-10 text-xs text-[#5B665F] mt-4">Active items across categories</div>
        </div>

        {/* Upcoming Bills */}
        <div
          onClick={() => navigate('/bills')}
          className="relative lp-card-hover p-5 cursor-pointer overflow-hidden"
        >
          <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-14 pointer-events-none" preserveAspectRatio="none">
            <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#FEF3C7" opacity="0.75" />
            <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#FDE68A" opacity="0.6" />
          </svg>
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-[12px] bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-[#77827B]">Upcoming Bills</div>
                <div className="text-2xl font-bold text-[#202923] leading-tight mt-0.5">{stats.upcomingBillsCount ?? 0}</div>
              </div>
            </div>
            <span className="w-7 h-7 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="relative z-10 text-xs text-[#5B665F] mt-4">
            Total due: <span className="font-semibold text-[#202923]">{formatCurrency(stats.upcomingBillsAmount || 0, currency)}</span>
          </div>
        </div>

        {/* Upcoming Renewals */}
        <div
          onClick={() => navigate('/renewals')}
          className="relative lp-card-hover p-5 cursor-pointer overflow-hidden"
        >
          <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-14 pointer-events-none" preserveAspectRatio="none">
            <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#DBEAFE" opacity="0.75" />
            <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#BFDBFE" opacity="0.6" />
          </svg>
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-[12px] bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-[#77827B]">Upcoming Renewals</div>
                <div className="text-2xl font-bold text-[#202923] leading-tight mt-0.5">{stats.upcomingRenewalsCount ?? 0}</div>
              </div>
            </div>
            <span className="w-7 h-7 rounded-full bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="relative z-10 text-xs text-[#5B665F] mt-4">Policies, IDs &amp; domains tracked</div>
        </div>

        {/* Money Saved */}
        <div
          onClick={() => navigate('/subscriptions')}
          className="relative lp-card-hover p-5 cursor-pointer overflow-hidden"
        >
          <svg viewBox="0 0 300 70" className="absolute bottom-0 inset-x-0 w-full h-14 pointer-events-none" preserveAspectRatio="none">
            <path d="M0,70 L0,42 Q90,18 180,45 T300,25 L300,70 Z" fill="#F3E8FF" opacity="0.8" />
            <path d="M0,70 L0,55 Q120,38 220,58 T300,40 L300,70 Z" fill="#E9D5FF" opacity="0.65" />
          </svg>
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-[12px] bg-[#F3E8FF] text-[#9333EA] flex items-center justify-center shrink-0">
                <PiggyBank className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-[#77827B]">Money Saved</div>
                <div className="text-2xl font-bold text-[#202923] leading-tight mt-0.5">
                  {formatCurrency(stats.moneySaved || 0, currency)}
                </div>
              </div>
            </div>
            <span className="w-7 h-7 rounded-full bg-[#F3E8FF] text-[#9333EA] flex items-center justify-center shrink-0">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="relative z-10 text-xs text-[#5B665F] mt-4">
            {stats.archivedSubsCount > 0
              ? `From ${stats.archivedSubsCount} archived subscription${stats.archivedSubsCount > 1 ? 's' : ''}/mo`
              : 'Archive unused subscriptions to track savings'}
          </div>
        </div>
      </div>

      {/* E. AI Assistant Widget */}
      <div className="relative lp-card p-6 overflow-hidden bg-gradient-to-r from-[#E6F5EC] via-[#F7FCF9] to-[#DFF3E9]">
        <svg viewBox="0 0 900 160" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          <path d="M0,160 L0,105 Q220,35 450,115 T900,60 L900,160 Z" fill="#CBEEDB" opacity="0.45" />
        </svg>

        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <img
            src="/assets/illustrations/robot-assistant.jpg"
            alt="LifePilot AI Assistant"
            className="w-16 h-16 rounded-2xl object-cover border-2 border-white shrink-0 shadow-subtle hidden sm:block"
          />

          <div className="flex-1 w-full min-w-0">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#202923]">Let me handle the little things.</h3>
                  {aiMode === 'demo' && (
                    <span className="lp-badge bg-white text-[#25866B] border border-[#BCE3CE]">
                      Demo Mode
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#5B665F] mt-0.5">
                  Tell me what you need. I&apos;ll organize and manage it for you.
                </p>
              </div>
              <button
                onClick={() => navigate('/assistant')}
                className="text-xs font-semibold text-[#25866B] hover:underline flex items-center gap-1 self-start md:self-auto"
              >
                Open full assistant <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQuickAiSubmit();
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-white p-1.5 rounded-full border border-[#E8EEE9] shadow-subtle"
            >
              <div className="flex items-center gap-2.5 flex-1 px-3.5">
                <Sparkles className="w-4 h-4 text-[#25866B] shrink-0" />
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="e.g., Remind me to pay my electricity bill on the 5th..."
                  className="w-full py-2 text-sm text-[#202923] placeholder:text-[#77827B]/70 focus:outline-none bg-transparent"
                />
              </div>
              <button
                type="submit"
                disabled={aiSending}
                className="inline-flex items-center justify-center gap-2 bg-[#25866B] hover:bg-[#1E6E58] text-white font-semibold text-sm px-5 py-2.5 rounded-full transition-all shadow-subtle shrink-0"
              >
                {aiSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{aiSending ? 'Processing...' : 'Ask LifePilot'}</span>
              </button>
            </form>

            <div className="flex flex-wrap gap-2 mt-3.5">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleQuickAiSubmit(p)}
                  disabled={aiSending}
                  className="text-xs px-3 py-1.5 rounded-full bg-white hover:bg-[#EFF8F2] border border-[#E8EEE9] hover:border-[#BCE3CE] text-[#202923] transition-colors"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Priorities + Deadlines + Weekly Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* B. Today's Priorities */}
        <div className="lg:col-span-2 lp-card p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#202923]">Today&apos;s Priorities</h3>
              <p className="text-xs text-[#77827B]">Important tasks ordered by urgency and due date</p>
            </div>
            <button onClick={() => navigate('/tasks')} className="text-xs font-medium text-[#25866B] hover:underline">
              View all tasks
            </button>
          </div>

          {!data?.todaysPriorities?.length ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <CheckCircle2 className="w-9 h-9 text-[#25866B]/40 mb-2" />
              <p className="text-sm font-medium text-[#202923]">All caught up!</p>
              <p className="text-xs text-[#77827B] mt-0.5">No pending tasks right now.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#E8EEE9]">
              {data.todaysPriorities.map((task: any) => {
                const isDone = task.status === 'completed';
                return (
                  <div key={task.id} className="py-3.5 flex items-center justify-between gap-3 group">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={() => toggleTaskComplete(task)}
                        className="mt-0.5 text-[#77827B] hover:text-[#25866B] transition-colors shrink-0"
                        aria-label="Toggle task completion"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-[#25866B]" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-sm font-medium ${isDone ? 'text-[#77827B]' : 'text-[#202923]'}`}>
                            {task.title}
                          </span>
                          <DemoBadge isDemo={task.is_demo} />
                        </div>
                        <div className="flex items-center gap-2.5 mt-1 text-xs text-[#77827B] flex-wrap">
                          <span>{task.category}</span>
                          {task.due_date && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDate(task.due_date, dateFormat)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`lp-badge capitalize ${
                          task.priority === 'high'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : task.priority === 'medium'
                            ? 'bg-[#FEF3C7] text-[#B45309]'
                            : 'bg-[#F1F7F2] text-[#77827B]'
                        }`}
                      >
                        {task.priority}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* C. Upcoming Deadlines */}
        <div className="lp-card p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#202923]">Upcoming Deadlines</h3>
              <p className="text-xs text-[#77827B]">Bills, renewals, bookings &amp; forms</p>
            </div>
          </div>

          {!data?.upcomingDeadlines?.length ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm font-medium text-[#202923]">No upcoming deadlines</p>
              <p className="text-xs text-[#77827B] mt-0.5">Add bills or renewals to see them here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.upcomingDeadlines.map((d: any) => {
                const days = daysUntil(d.date);
                return (
                  <div
                    key={`${d.category}-${d.id}`}
                    onClick={() => navigate(d.link)}
                    className="p-3 rounded-[12px] bg-[#F8FAF8] hover:bg-[#F1F7F2] border border-[#E8EEE9] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`lp-badge ${CATEGORY_BADGE[d.category] || 'bg-[#EFF8F2] text-[#25866B]'}`}>
                        {d.category}
                      </span>
                      <span className="text-[11px] font-medium text-[#77827B]">
                        {days === null
                          ? ''
                          : days < 0
                          ? `${Math.abs(days)}d overdue`
                          : days === 0
                          ? 'Today'
                          : `In ${days}d`}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[#202923] mt-1.5 truncate">{d.title}</div>
                    <div className="flex items-center justify-between text-xs text-[#77827B] mt-0.5">
                      <span className="truncate">{d.subtitle}</span>
                      <span>{formatDate(d.date, dateFormat)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* D. Weekly Activity Chart */}
      <div className="lp-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#202923]">Weekly Activity</h3>
            <p className="text-xs text-[#77827B]">Tasks added vs. completed over the last 7 days (live database)</p>
          </div>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.weeklyActivity || []} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E8EEE9" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#77827B', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: '#77827B', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E8EEE9',
                  borderRadius: '12px',
                  fontSize: '12px',
                  boxShadow: '0 4px 16px -2px rgba(32, 41, 35, 0.08)',
                }}
              />
              <Bar dataKey="added" name="Added" fill="#DFF3E9" radius={[6, 6, 0, 0]} barSize={20} />
              <Bar dataKey="completed" name="Completed" fill="#25866B" radius={[6, 6, 0, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
