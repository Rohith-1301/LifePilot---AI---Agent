import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch } from '../lib/api';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  timezone: string;
  currency: string;
  date_format: string;
  reminder_days_default: number;
  onboarding_completed: number;
  ai_proactive: number;
  notify_bills: number;
  notify_renewals: number;
  notify_tasks: number;
  notify_approvals: number;
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextType {
  user: UserProfile | null;
  aiMode: 'demo' | 'live_gemini' | 'live_openai';
  unreadCount: number;
  pendingApprovalsCount: number;
  refreshUser: () => Promise<void>;
  refreshBadges: () => Promise<void>;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextType>({
  user: null,
  aiMode: 'demo',
  unreadCount: 0,
  pendingApprovalsCount: 0,
  refreshUser: async () => {},
  refreshBadges: async () => {},
  showToast: () => {},
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [aiMode, setAiMode] = useState<'demo' | 'live_gemini' | 'live_openai'>('demo');
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const [u, health] = await Promise.all([
        apiFetch<UserProfile>('/api/user'),
        apiFetch<{ ok: boolean; aiMode: 'demo' | 'live_gemini' | 'live_openai' }>('/api/health'),
      ]);
      setUser(u);
      setAiMode(health.aiMode);
    } catch {
      // handled gracefully
    }
  }, []);

  const refreshBadges = useCallback(async () => {
    try {
      const [notifs, approvals] = await Promise.all([
        apiFetch<any[]>('/api/notifications'),
        apiFetch<any[]>('/api/approvals'),
      ]);
      setUnreadCount(notifs.filter((n) => !n.is_read).length);
      setPendingApprovalsCount(approvals.filter((a) => a.status === 'pending').length);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshUser();
    refreshBadges();
  }, [refreshUser, refreshBadges]);

  return (
    <AppContext.Provider value={{ user, aiMode, unreadCount, pendingApprovalsCount, refreshUser, refreshBadges, showToast }}>
      {children}
      {/* Toast Stack */}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-[12px] border shadow-card text-sm font-medium flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2 ${
              t.type === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                : t.type === 'info'
                ? 'bg-[#EFF8F2] border-[#BCE3CE] text-[#25866B]'
                : 'bg-white border-[#D5E2D8] text-[#202923]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                t.type === 'error' ? 'bg-[#DC2626]' : 'bg-[#25866B]'
              }`}
            />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
