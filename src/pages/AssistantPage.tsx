import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Send,
  Plus,
  Trash2,
  Paperclip,
  ShieldCheck,
  Check,
  X,
  ArrowUpRight,
  ShoppingCart,
  Loader2,
  Bot,
  Landmark,
  FileText,
  Calendar,
  Receipt,
  CheckCircle2,
  Mic,
} from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api';
import { useApp } from '../context/AppContext';

const STARTER_PROMPTS = [
  'Remind me to pay my internet bill next Friday.',
  'Find my upcoming subscription renewals.',
  'I need to renew my vehicle insurance next month.',
  'Help me plan a 3-day trip to Bangalore.',
  'Create a weekly grocery list for two people.',
  'Cancel my Netflix subscription.',
];

export function AssistantPage() {
  const { user, aiMode, refreshBadges, showToast } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<string | null>((location.state as any)?.conversationId || null);
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [draftEdits, setDraftEdits] = useState<Record<string, Array<{ name: string; quantity: string; category: string; priority: string }>>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadConversations = useCallback(async () => {
    const list = await apiFetch<any[]>('/api/conversations');
    setConversations(list);
    if (list.length === 0) {
      const created = await apiFetch<any>('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({ title: 'LifePilot Assistant' }),
      });
      setConversations([created]);
      setActiveId(created.id);
    } else if (!activeId || !list.some((c) => c.id === activeId)) {
      setActiveId(list[0].id);
    }
  }, [activeId]);

  const loadMessages = useCallback(async (convId: string) => {
    const msgs = await apiFetch<any[]>(`/api/conversations/${convId}/messages`);
    setMessages(msgs);
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeId) {
      loadMessages(activeId);
    }
  }, [activeId, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const createNewConversation = async () => {
    const created = await apiFetch<any>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Conversation' }),
    });
    setConversations((prev) => [created, ...prev]);
    setActiveId(created.id);
  };

  const deleteConversation = async (id: string) => {
    await apiFetch(`/api/conversations/${id}`, { method: 'DELETE' });
    const remaining = conversations.filter((c) => c.id !== id);
    setConversations(remaining);
    if (activeId === id) {
      setActiveId(remaining[0]?.id || null);
      if (remaining.length === 0) createNewConversation();
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || !activeId || sending) return;
    setInput('');
    setSending(true);

    const tempUser = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
      metadata: '{}',
    };
    setMessages((prev) => [...prev, tempUser]);

    try {
      const res = await apiFetch<{ userMessage: any; assistantMessage: any }>(
        `/api/conversations/${activeId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ content: text }),
        }
      );
      setMessages((prev) => [...prev.filter((m) => m.id !== tempUser.id), res.userMessage, res.assistantMessage]);
      await Promise.all([loadConversations(), refreshBadges()]);
    } catch (e: any) {
      showToast(e.message || 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeId) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', file.name);
      fd.append('category', 'Forms');
      await apiFetch('/api/documents', { method: 'POST', body: fd });
      showToast(`Uploaded "${file.name}" to Documents`);
      await sendMessage(`I uploaded "${file.name}". Help me organize or fill out any related form tasks.`);
    } catch (err: any) {
      showToast(err.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApprovalDecision = async (approvalId: string, decision: 'approved' | 'rejected') => {
    try {
      const updated = await apiFetch(`/api/approvals/${approvalId}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      showToast(decision === 'approved' ? 'Action approved & executed' : 'Action rejected');
      setMessages((prev) =>
        prev.map((m) => {
          try {
            const meta = JSON.parse(m.metadata || '{}');
            if (meta.approvalRequest?.id === approvalId) {
              meta.approvalRequest = updated;
              return { ...m, metadata: JSON.stringify(meta) };
            }
          } catch {
            // ignore
          }
          return m;
        })
      );
      refreshBadges();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const saveGroceryDraft = async (msgId: string, listName: string, items: any[]) => {
    try {
      await apiFetch('/api/groceries/save-draft', {
        method: 'POST',
        body: JSON.stringify({ listName, items }),
      });
      showToast('Grocery list saved to Grocery Manager!');
      navigate('/groceries');
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const currency = user?.currency || 'INR';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 h-[calc(100vh-8.5rem)] min-h-[540px]">
      {/* Conversation History Sidebar */}
      <div className="hidden lg:flex flex-col lp-card overflow-hidden">
        <div className="p-4 border-b border-[#E8EEE9] flex items-center justify-between">
          <span className="text-sm font-semibold text-[#202923]">Conversations</span>
          <button onClick={createNewConversation} className="lp-btn-secondary py-1.5 px-2.5 text-xs">
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-[12px] cursor-pointer text-sm transition-colors ${
                c.id === activeId ? 'bg-[#EFF8F2] text-[#25866B] font-medium' : 'text-[#202923] hover:bg-[#F8FAF8]'
              }`}
            >
              <span className="truncate">{c.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation(c.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 text-[#77827B] hover:text-[#DC2626] transition-opacity"
                aria-label="Delete conversation"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <div className="p-3.5 border-t border-[#E8EEE9] bg-[#F8FAF8]">
          <div className="text-[11px] font-medium text-[#202923]">
            {aiMode === 'demo' ? 'Demo AI Mode Active' : `Live AI (${aiMode.replace('live_', '')})`}
          </div>
          <div className="text-[11px] text-[#77827B] mt-0.5">
            {aiMode === 'demo'
              ? 'All actions save to your real database. Add GEMINI_API_KEY in .env for live LLM.'
              : 'Connected to live LLM with real database tools.'}
          </div>
        </div>
      </div>

      {/* Main Chat Panel */}
      <div className="lg:col-span-3 lp-card flex flex-col overflow-hidden">
        {/* Chat Header */}
        <div className="px-5 py-3.5 border-b border-[#E8EEE9] bg-gradient-to-r from-[#DFF3E9]/85 via-[#EFF8F2] to-[#DFF3E9]/75 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-white border border-[#BCE3CE] shadow-subtle flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[#25866B]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#202923]">LifePilot AI Assistant</span>
                <span className="lp-badge bg-white text-[#25866B] border border-[#BCE3CE]">
                  {aiMode === 'demo' ? 'Demo Mode' : 'Live AI'}
                </span>
              </div>
              <div className="text-[11px] text-[#5B665F]">
                Natural-language life admin • Explicit approval required for sensitive actions
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                onClick={() => navigate('/bills')}
                className="w-8 h-8 rounded-[10px] bg-white/90 border border-[#E8EEE9] text-[#25866B] flex items-center justify-center hover:bg-white shadow-subtle"
                title="Bills & Payments"
              >
                <Landmark className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigate('/documents')}
                className="w-8 h-8 rounded-[10px] bg-white/90 border border-[#E8EEE9] text-[#D97706] flex items-center justify-center hover:bg-white shadow-subtle"
                title="Forms & Documents"
              >
                <FileText className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigate('/tasks')}
                className="w-8 h-8 rounded-[10px] bg-white/90 border border-[#E8EEE9] text-[#7C3AED] flex items-center justify-center hover:bg-white shadow-subtle"
                title="My Tasks"
              >
                <Calendar className="w-4 h-4" />
              </button>
            </div>
            <button onClick={createNewConversation} className="lg:hidden lp-btn-secondary py-1.5 px-3 text-xs">
              <Plus className="w-3.5 h-3.5" /> New Chat
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAF8]/60">
          {messages.map((m, msgIdx) => {
            const isUser = m.role === 'user';
            let meta: any = {};
            try {
              meta = JSON.parse(m.metadata || '{}');
            } catch {
              meta = {};
            }

            const draftItems = draftEdits[m.id] || meta.groceryDraft?.items;

            return (
              <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-[16px] px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[#25866B] text-white rounded-br-sm'
                      : 'bg-white border border-[#E8EEE9] text-[#202923] rounded-bl-sm shadow-subtle'
                  }`}
                >
                  {!isUser && meta.classification && (
                    <div className="mb-1.5">
                      <span className="lp-badge bg-[#EFF8F2] text-[#25866B] text-[10px]">
                        {meta.classification}
                      </span>
                    </div>
                  )}

                  <div className="whitespace-pre-wrap">
                    {m.content.split('\n').map((line: string, lineIdx: number) => {
                      const billMatch = !isUser && line.match(/^•\s+\*\*(.+?)\*\*\s+\((.+?)\)\s+—\s+\*\*(.+?)\*\*\s+•\s+Due\s+`(.+?)`\s+\((.+?)\)/);
                      if (billMatch) {
                        const [, bName, bProv, bAmt, bDue, bStatus] = billMatch;
                        const isDueSoon = bStatus.includes('due') || bStatus.includes('overdue');
                        return (
                          <div
                            key={lineIdx}
                            className="my-1.5 px-3 py-2 rounded-[12px] bg-[#F8FAF8] border border-[#E8EEE9] flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${isDueSoon ? 'bg-[#FEF3C7] text-[#D97706]' : 'bg-[#EFF8F2] text-[#25866B]'}`}>
                                <Receipt className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0 text-xs">
                                <span className="font-semibold text-[#202923]">{bName}</span>{' '}
                                <span className="text-[#77827B]">({bProv})</span>{' '}
                                <span className="font-bold text-[#202923]">— {bAmt}</span>{' '}
                                <span className="text-[#77827B]">• Due {bDue}</span>{' '}
                                <span className={isDueSoon ? 'text-[#DC2626] font-medium' : 'text-[#2563EB] font-medium'}>
                                  ({bStatus})
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => sendMessage(`Pay my ${bName}`)}
                              className="shrink-0 px-2.5 py-1 rounded-full bg-[#EFF8F2] hover:bg-[#25866B] text-[#25866B] hover:text-white border border-[#BCE3CE] text-[11px] font-semibold transition-colors"
                            >
                              Approve Bill
                            </button>
                          </div>
                        );
                      }
                      return (
                        <div key={lineIdx} className={line === '' ? 'h-2' : ''}>
                          {line.split(/(\*\*.*?\*\*)/g).map((part: string, idx: number) =>
                            part.startsWith('**') && part.endsWith('**') ? (
                              <strong key={idx} className="font-semibold">
                                {part.slice(2, -2)}
                              </strong>
                            ) : (
                              <span key={idx}>{part}</span>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Action Taken Chip */}
                  {meta.actionTaken && (
                    <button
                      onClick={() => navigate(meta.actionTaken.link || '/')}
                      className="mt-3 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-[#EFF8F2] hover:bg-[#DFF3E9] border border-[#BCE3CE] text-xs font-medium text-[#25866B] transition-colors"
                    >
                      <span className="truncate">{meta.actionTaken.summary}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}

                  {/* Inline Human Approval Card */}
                  {meta.approvalRequest && (
                    <div className="mt-3 p-3.5 rounded-[12px] bg-[#FFFBEB] border border-[#FDE68A] text-[#202923]">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309]">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Approval Required</span>
                      </div>
                      <div className="text-sm font-semibold mt-1">{meta.approvalRequest.title}</div>
                      <p className="text-xs text-[#77827B] mt-0.5">{meta.approvalRequest.description}</p>
                      {meta.approvalRequest.estimated_amount > 0 && (
                        <div className="text-xs font-medium mt-1.5">
                          Estimated amount: {formatCurrency(meta.approvalRequest.estimated_amount, currency)}
                        </div>
                      )}
                      {meta.approvalRequest.status === 'pending' ? (
                        <div className="flex items-center gap-2 mt-3">
                          <button
                            onClick={() => handleApprovalDecision(meta.approvalRequest.id, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#25866B] hover:bg-[#1E6E58] text-white text-xs font-medium"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleApprovalDecision(meta.approvalRequest.id, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white hover:bg-[#FEF2F2] border border-[#E8EEE9] text-[#DC2626] text-xs font-medium"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2.5 text-xs font-medium text-[#25866B]">
                          Status: <span className="capitalize">{meta.approvalRequest.status}</span> — {meta.approvalRequest.execution_result}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Inline Editable Grocery Draft */}
                  {meta.groceryDraft && draftItems && (
                    <div className="mt-3 p-3.5 rounded-[12px] bg-[#F8FAF8] border border-[#E8EEE9]">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-[#202923] flex items-center gap-1.5">
                          <ShoppingCart className="w-3.5 h-3.5 text-[#25866B]" />
                          {meta.groceryDraft.listName}
                        </span>
                        <span className="text-[11px] text-[#77827B]">{draftItems.length} items</span>
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {draftItems.map((it: any, idx: number) => (
                          <div key={idx} className="flex items-center gap-2 text-xs">
                            <input
                              value={it.name}
                              onChange={(e) => {
                                const copy = [...draftItems];
                                copy[idx] = { ...copy[idx], name: e.target.value };
                                setDraftEdits((prev) => ({ ...prev, [m.id]: copy }));
                              }}
                              className="flex-1 bg-white border border-[#E8EEE9] rounded-lg px-2 py-1 text-xs"
                            />
                            <input
                              value={it.quantity}
                              onChange={(e) => {
                                const copy = [...draftItems];
                                copy[idx] = { ...copy[idx], quantity: e.target.value };
                                setDraftEdits((prev) => ({ ...prev, [m.id]: copy }));
                              }}
                              className="w-20 bg-white border border-[#E8EEE9] rounded-lg px-2 py-1 text-xs"
                            />
                            <button
                              onClick={() => {
                                const copy = draftItems.filter((_: any, i: number) => i !== idx);
                                setDraftEdits((prev) => ({ ...prev, [m.id]: copy }));
                              }}
                              className="text-[#77827B] hover:text-[#DC2626] p-1"
                              aria-label="Remove item"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <button
                        onClick={() => saveGroceryDraft(m.id, meta.groceryDraft.listName, draftItems)}
                        className="mt-3 w-full lp-btn-primary py-2 text-xs"
                      >
                        Save Grocery List
                      </button>
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-[#77827B] mt-1 px-1">
                  {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>

                {/* Friendly Centered Robot Illustration Banner below initial welcome message */}
                {msgIdx === 0 && !isUser && (
                  <div className="w-full flex justify-center my-2">
                    <div className="relative w-full max-w-lg h-32 rounded-[20px] bg-gradient-to-r from-[#EFF8F2] via-[#DFF3E9] to-[#EFF8F2] border border-[#BCE3CE] flex items-center justify-center overflow-hidden shadow-subtle">
                      <svg viewBox="0 0 500 130" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
                        <path d="M0,130 L0,85 Q125,20 250,75 T500,45 L500,130 Z" fill="#25866B" opacity="0.16" />
                        <path d="M60,130 Q175,35 310,95 T460,55 L500,130 Z" fill="#1E6E58" opacity="0.22" />
                      </svg>
                      <div className="relative z-10 flex items-center gap-6">
                        <div className="hidden sm:flex flex-col gap-2 items-end">
                          <span className="w-8 h-8 rounded-[10px] bg-white/95 border border-[#E8EEE9] text-[#25866B] flex items-center justify-center shadow-subtle -rotate-6">
                            <Calendar className="w-4 h-4" />
                          </span>
                          <span className="w-7 h-7 rounded-[9px] bg-white/95 border border-[#E8EEE9] text-[#D97706] flex items-center justify-center shadow-subtle rotate-6">
                            <Receipt className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <img
                          src="/assets/illustrations/robot-assistant.jpg"
                          alt="LifePilot AI Assistant"
                          className="w-24 h-24 rounded-full object-cover border-2 border-white shadow-md"
                        />
                        <div className="hidden sm:flex flex-col gap-2 items-start">
                          <span className="w-8 h-8 rounded-[10px] bg-white/95 border border-[#E8EEE9] text-[#25866B] flex items-center justify-center shadow-subtle rotate-6">
                            <FileText className="w-4 h-4" />
                          </span>
                          <span className="w-7 h-7 rounded-[9px] bg-white/95 border border-[#E8EEE9] text-[#25866B] flex items-center justify-center shadow-subtle -rotate-6">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {sending && (
            <div className="flex items-start">
              <div className="bg-white border border-[#E8EEE9] rounded-[16px] px-4 py-3 text-xs text-[#77827B] flex items-center gap-2 shadow-subtle">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#25866B]" />
                <span>LifePilot AI is thinking...</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Suggested Prompts + Input */}
        <div className="p-4 border-t border-[#E8EEE9] bg-white">
          <div className="flex gap-2 overflow-x-auto pb-2.5 mb-1">
            {STARTER_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => sendMessage(p)}
                disabled={sending}
                className="shrink-0 text-xs px-3 py-1.5 rounded-full bg-[#F8FAF8] hover:bg-[#EFF8F2] border border-[#E8EEE9] hover:border-[#BCE3CE] text-[#202923] transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileAttach}
              accept=".pdf,.txt,.png,.jpg,.jpeg,.json,.csv"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="p-2.5 rounded-[12px] border border-[#E8EEE9] hover:bg-[#F1F7F2] text-[#77827B] hover:text-[#202923] transition-colors"
              title="Attach document"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask LifePilot AI to remind, plan, organize, or draft..."
              className="lp-input flex-1"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center justify-center gap-2 bg-[#25866B] hover:bg-[#1E6E58] text-white font-semibold text-sm px-5 py-2.5 rounded-[12px] transition-all shadow-subtle shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
