import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, Check, X, Pencil, History } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, DemoBadge } from '../components/Modal';

export function ApprovalsPage() {
  const { user, refreshBadges, showToast } = useApp();
  const [approvals, setApprovals] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [editTarget, setEditTarget] = useState<any>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [a, l] = await Promise.all([apiFetch<any[]>('/api/approvals'), apiFetch<any[]>('/api/activity-logs')]);
      setApprovals(a);
      setLogs(l);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const decide = async (id: string, decision: 'approved' | 'rejected', editedTitle?: string, editedAmount?: number) => {
    try {
      await apiFetch(`/api/approvals/${id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision, editedTitle, editedAmount }),
      });
      showToast(decision === 'approved' ? 'Action approved and executed' : 'Action rejected');
      setEditTarget(null);
      await Promise.all([loadData(), refreshBadges()]);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const currency = user?.currency || 'INR';
  const pending = approvals.filter((a) => a.status === 'pending');
  const history = approvals.filter((a) => a.status !== 'pending');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#202923]">Human Approval Center</h2>
        <p className="text-xs text-[#77827B] mt-0.5">
          LifePilot AI never executes financial, cancellation, booking, or form submission actions without your explicit approval.
        </p>
      </div>

      {/* Pending Approvals */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-[#202923]">Pending Approvals ({pending.length})</h3>
        {loading ? (
          <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading approvals...</div>
        ) : pending.length === 0 ? (
          <div className="lp-card p-10 text-center">
            <ShieldCheck className="w-8 h-8 text-[#25866B]/50 mx-auto mb-2" />
            <p className="text-sm font-medium text-[#202923]">No pending approval requests</p>
            <p className="text-xs text-[#77827B] mt-1">Sensitive actions requested by the AI will appear here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pending.map((a) => (
              <div key={a.id} className="lp-card p-5 border-[#FDE68A] bg-[#FFFBEB]/40">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="lp-badge bg-[#FEF3C7] text-[#B45309] capitalize">{a.action_type.replace('_', ' ')}</span>
                    <DemoBadge isDemo={a.is_demo} />
                  </div>
                  {a.estimated_amount > 0 && (
                    <span className="text-base font-bold text-[#202923]">{formatCurrency(a.estimated_amount, currency)}</span>
                  )}
                </div>
                <h4 className="text-base font-semibold text-[#202923] mt-2.5">{a.title}</h4>
                <p className="text-xs text-[#202923]/80 mt-1">{a.description}</p>
                <div className="mt-3 p-2.5 rounded-[10px] bg-white border border-[#E8EEE9] text-xs text-[#77827B]">
                  <strong className="text-[#202923]">Reason:</strong> {a.reason}
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <button onClick={() => decide(a.id, 'approved')} className="lp-btn-primary py-2 px-3.5 text-xs">
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => {
                      setEditTarget(a);
                      setEditTitle(a.title);
                      setEditAmount(String(a.estimated_amount || 0));
                    }}
                    className="lp-btn-outline py-2 px-3.5 text-xs"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => decide(a.id, 'rejected')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-white hover:bg-[#FEF2F2] border border-[#E8EEE9] text-[#DC2626] text-xs font-medium"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reviewed History & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lp-card p-5">
          <h3 className="text-sm font-semibold text-[#202923] mb-3">Approval History</h3>
          {history.length === 0 ? (
            <p className="text-xs text-[#77827B] py-6 text-center">No reviewed requests yet.</p>
          ) : (
            <div className="divide-y divide-[#E8EEE9]">
              {history.map((h) => (
                <div key={h.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#202923]">{h.title}</span>
                    <span className={`lp-badge capitalize ${h.status === 'approved' ? 'bg-[#DFF3E9] text-[#25866B]' : 'bg-[#FEE2E2] text-[#B91C1C]'}`}>
                      {h.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#77827B] mt-1">{h.execution_result}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lp-card p-5">
          <h3 className="text-sm font-semibold text-[#202923] mb-3 flex items-center gap-1.5">
            <History className="w-4 h-4 text-[#25866B]" /> Audit &amp; Activity Log
          </h3>
          <div className="divide-y divide-[#E8EEE9] max-h-80 overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 text-xs">
                <div className="flex items-center justify-between text-[#202923] font-medium">
                  <span className="capitalize">{l.action.replace(/_/g, ' ')}</span>
                  <span className="text-[11px] text-[#77827B]">{new Date(l.created_at).toLocaleString()}</span>
                </div>
                <div className="text-[#77827B] mt-0.5">{l.details}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Edit Before Approve Modal */}
      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Edit & Approve Request">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editTarget) decide(editTarget.id, 'approved', editTitle, Number(editAmount));
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Action Title</label>
            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="lp-input" required />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Estimated Amount ({currency})</label>
            <input type="number" step="0.01" value={editAmount} onChange={(e) => setEditAmount(e.target.value)} className="lp-input" />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setEditTarget(null)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">Save &amp; Approve</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
