import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';
import { DemoBadge } from '../components/Modal';

export function NotificationsPage() {
  const { refreshBadges, showToast } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setItems(await apiFetch<any[]>('/api/notifications'));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (n: any) => {
    if (!n.is_read) {
      await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PATCH' });
      await Promise.all([load(), refreshBadges()]);
    }
    navigate(n.link || '/');
  };

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    showToast('All notifications marked read');
    await Promise.all([load(), refreshBadges()]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#202923]">Notifications</h2>
          <p className="text-xs text-[#77827B] mt-0.5">Generated automatically from your stored bills, renewals, tasks, and approvals</p>
        </div>
        <button onClick={markAllRead} className="lp-btn-secondary self-start sm:self-auto">
          <CheckCheck className="w-4 h-4" /> Mark All Read
        </button>
      </div>

      <div className="lp-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#77827B]">Loading notifications...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-8 h-8 text-[#77827B]/50 mx-auto mb-2" />
            <p className="text-sm font-medium text-[#202923]">You&apos;re all caught up</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E8EEE9]">
            {items.map((n) => (
              <div
                key={n.id}
                onClick={() => markRead(n)}
                className={`p-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                  n.is_read ? 'bg-white hover:bg-[#F8FAF8]' : 'bg-[#EFF8F2]/50 hover:bg-[#EFF8F2]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${n.is_read ? 'bg-[#E8EEE9]' : 'bg-[#25866B]'}`} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[#202923]">{n.title}</span>
                      <span className="lp-badge bg-[#F1F7F2] text-[#77827B] capitalize">{n.type}</span>
                      <DemoBadge isDemo={n.is_demo} />
                    </div>
                    <p className="text-xs text-[#77827B] mt-0.5">{n.message}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#77827B] shrink-0" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
