import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, Search, Sparkles, Trash2, ShieldCheck, ExternalLink, Clock, ArrowRight, Folder } from 'lucide-react';
import { apiFetch, formatDate, daysUntil } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, ConfirmDialog, DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

const CATEGORIES = ['Personal ID', 'Insurance', 'Forms', 'Financial', 'Travel', 'Other'];

const CAT_BADGE: Record<string, string> = {
  Insurance: 'bg-[#FFEDD5] text-[#C2410C]',
  'Personal ID': 'bg-[#CCFBF1] text-[#0F766E]',
  Forms: 'bg-[#DBEAFE] text-[#1D4ED8]',
  Financial: 'bg-[#F3E8FF] text-[#7E22CE]',
  Travel: 'bg-[#E0F2FE] text-[#0369A1]',
};

export function DocumentsPage() {
  const { user, pendingApprovalsCount, refreshBadges, showToast } = useApp();
  const navigate = useNavigate();
  const dropInputRef = useRef<HTMLInputElement>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Personal ID');
  const [expiryDate, setExpiryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const [formModalDoc, setFormModalDoc] = useState<any>(null);
  const [formFields, setFormFields] = useState<any[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const loadDocs = useCallback(async () => {
    try {
      setDocs(await apiFetch<any[]>('/api/documents'));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('category', category);
      if (expiryDate) fd.append('expiry_date', expiryDate);
      if (notes) fd.append('notes', notes);
      if (file) fd.append('file', file);
      await apiFetch('/api/documents', { method: 'POST', body: fd });
      showToast('Document uploaded');
      setUploadOpen(false);
      setTitle('');
      setExpiryDate('');
      setNotes('');
      setFile(null);
      loadDocs();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const openFormAssistant = async (doc: any) => {
    try {
      const res = await apiFetch<{ documentTitle: string; fields: any[] }>(`/api/documents/${doc.id}/suggest-form`, {
        method: 'POST',
      });
      setFormModalDoc(doc);
      setFormFields(res.fields);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const submitFormForApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formModalDoc) return;
    try {
      await apiFetch('/api/approvals', {
        method: 'POST',
        body: JSON.stringify({
          action_type: 'submit_form',
          title: `Submit Form Using "${formModalDoc.title}"`,
          description: `Fields reviewed: ${formFields.map((f) => `${f.label}: ${f.value || 'Not provided'}`).join(' • ')}`,
          estimated_amount: 0,
          reason: 'Sensitive form submissions require explicit user review and approval.',
          payload: { documentId: formModalDoc.id, fields: formFields },
        }),
      });
      showToast('Form submission sent to Approval Center');
      setFormModalDoc(null);
      await refreshBadges();
      navigate('/approvals');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/documents/${deleteTarget.id}`, { method: 'DELETE' });
    showToast('Document deleted');
    loadDocs();
  };

  const filtered = docs.filter((d) => {
    if (catFilter !== 'all' && d.category !== catFilter) return false;
    if (search && !d.title.toLowerCase().includes(search.toLowerCase()) && !d.file_name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const dateFormat = user?.date_format || 'DD/MM/YYYY';
  const expiringSoonCount = docs.filter((d) => {
    const days = daysUntil(d.expiry_date);
    return days !== null && days <= 180;
  }).length;
  const aiAssistedCount = docs.filter((d) => d.extracted_data && d.extracted_data !== '{}').length || docs.length;

  const handleQuickDrop = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setFile(picked);
    setTitle(picked.name.replace(/\.[^.]+$/, ''));
    setUploadOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#202923]">Forms &amp; Documents</h2>
          <p className="text-xs text-[#77827B] mt-0.5">Store documents, track expiry dates, and review AI-assisted form drafts</p>
        </div>
        <button onClick={() => setUploadOpen(true)} className="lp-btn-primary self-start sm:self-auto">
          <Upload className="w-4 h-4" /> Upload Document
        </button>
      </div>

      {/* Hero Banner */}
      <div className="relative rounded-[20px] overflow-hidden border border-[#E8EEE9] bg-white shadow-subtle">
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:h-[165px]">
          <div className="lg:col-span-7 relative p-5 sm:p-6 flex flex-col justify-center gap-2.5 bg-gradient-to-br from-[#F4FAF6] via-white to-[#E6F5EC]">
            <svg viewBox="0 0 600 180" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
              <path d="M0,180 L0,130 Q120,175 260,150 T540,65 L600,0 L600,180 Z" fill="#DFF3E9" opacity="0.55" />
              <path d="M0,180 L0,150 Q140,190 310,160 T570,40 L600,0 L600,25 Q540,105 335,172 Q165,195 0,180 Z" fill="#25866B" opacity="0.88" />
            </svg>
            <div className="relative z-10">
              <h3 className="text-xl sm:text-2xl font-bold text-[#202923] tracking-tight">Forms &amp; Documents</h3>
              <p className="text-xs sm:text-sm text-[#5B665F] mt-0.5">
                Here&apos;s all your important paperwork, kept safe and organized by AI.
              </p>
              {pendingApprovalsCount > 0 && (
                <button
                  onClick={() => navigate('/approvals')}
                  className="mt-2.5 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#F59E0B]/40 text-[#92400E] text-xs font-semibold transition-colors shadow-subtle"
                >
                  <FileText className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>{pendingApprovalsCount} pending approval{pendingApprovalsCount > 1 ? 's' : ''} awaiting your review</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative h-[150px] lg:h-[165px] overflow-hidden bg-[#E6F5EC]">
            <SmartImage
              src="/assets/documents/paperwork-hero.jpg"
              alt="Organized paperwork and important documents on a sunlit wooden desk"
              eager
              className="w-full h-full object-cover"
            />
            <svg viewBox="0 0 80 180" className="hidden lg:block absolute inset-y-0 left-0 h-full w-14 pointer-events-none" preserveAspectRatio="none">
              <path d="M0,0 L46,0 Q12,90 52,180 L0,180 Z" fill="#E8F6EE" />
              <path d="M44,0 Q10,90 50,180 L60,180 Q20,90 54,0 Z" fill="#25866B" opacity="0.88" />
            </svg>
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: All Documents */}
        <div className="lg:col-span-8 space-y-4">
          <h3 className="text-base font-bold text-[#202923]">All Documents</h3>

          <div className="lp-card p-3 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#77827B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search & filter" className="lp-input pl-9 py-2 text-xs" />
            </div>
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="lp-input py-2 text-xs sm:w-48">
              <option value="all">All Categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {loading ? (
            <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading documents...</div>
          ) : filtered.length === 0 ? (
            <div className="lp-card p-12 text-center">
              <img
                src="/assets/illustrations/documents-folder.svg"
                alt="Organized documents folder"
                className="w-24 h-24 mx-auto mb-3 object-contain"
              />
              <p className="text-sm font-medium text-[#202923]">No documents found</p>
              <p className="text-xs text-[#77827B] mt-1">Upload PDFs, IDs, or forms to organize and extract fields.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((d) => (
                <div key={d.id} className="lp-card p-4 flex flex-col justify-between">
                  <div>
                    {d.file_type?.startsWith('image/') && d.file_path && (
                      <div className="mb-3 aspect-[16/9] w-full overflow-hidden rounded-[12px] border border-[#E8EEE9] bg-[#F8FAF8]">
                        <img
                          src={d.file_path}
                          alt={d.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-[12px] bg-[#EFF8F2] text-[#25866B] border border-[#BCE3CE] flex items-center justify-center shrink-0">
                        <Folder className="w-5 h-5 fill-[#25866B]/20" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-semibold text-[#202923] truncate">{d.title}</h4>
                          <DemoBadge isDemo={d.is_demo} />
                        </div>
                        <div className="text-xs text-[#77827B] truncate mt-0.5">{d.file_name}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      <span className={`lp-badge ${CAT_BADGE[d.category] || 'bg-[#F1F7F2] text-[#202923]'}`}>{d.category}</span>
                      {d.expiry_date && (
                        <span className="lp-badge bg-[#FEF3C7] text-[#B45309]">
                          Expires {formatDate(d.expiry_date, dateFormat)}
                        </span>
                      )}
                    </div>
                    {d.notes && <p className="text-xs text-[#77827B] mt-2.5">{d.notes}</p>}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-[#E8EEE9]">
                    <button
                      onClick={() => openFormAssistant(d)}
                      className="text-xs font-semibold text-[#25866B] hover:underline flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> AI Form Helper
                    </button>
                    <div className="flex items-center gap-1.5">
                      {d.file_path && (
                        <a
                          href={d.file_path}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg text-[#77827B] hover:text-[#25866B] hover:bg-[#EFF8F2]"
                          title="Preview file"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        onClick={() => setDeleteTarget(d)}
                        className="p-1.5 rounded-lg text-[#77827B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Documents Quick Stats */}
        <div className="lg:col-span-4 lp-card p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#202923]">Documents Quick Stats</h3>

          <div className="grid grid-cols-2 gap-3">
            <div
              onClick={() => navigate('/approvals')}
              className="p-3.5 rounded-[14px] bg-[#FFFBEB] border border-[#FDE68A]/70 cursor-pointer hover:bg-[#FEF3C7]/60 transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center mb-2">
                <FileText className="w-4 h-4" />
              </div>
              <div className="text-[11px] font-medium text-[#77827B]">Pending Review:</div>
              <div className="text-xl font-bold text-[#202923] mt-0.5">{pendingApprovalsCount}</div>
            </div>

            <div className="p-3.5 rounded-[14px] bg-[#FAF5FF] border border-[#E9D5FF]/70">
              <div className="w-7 h-7 rounded-lg bg-[#F3E8FF] text-[#9333EA] flex items-center justify-center mb-2">
                <Clock className="w-4 h-4" />
              </div>
              <div className="text-[11px] font-medium text-[#77827B]">Expiring Soon:</div>
              <div className="text-xl font-bold text-[#202923] mt-0.5">{expiringSoonCount}</div>
            </div>
          </div>

          <div className="p-3.5 rounded-[14px] bg-[#EFF8F2] border border-[#BCE3CE] flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#DFF3E9] text-[#25866B] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="text-xs font-semibold text-[#202923]">
              AI Assisted: <span className="text-sm font-bold text-[#25866B]">{aiAssistedCount}</span>
            </div>
          </div>

          <input
            ref={dropInputRef}
            type="file"
            className="hidden"
            onChange={handleQuickDrop}
            accept=".pdf,.txt,.png,.jpg,.jpeg,.json,.csv"
          />
          <button
            type="button"
            onClick={() => dropInputRef.current?.click()}
            className="w-full p-5 rounded-[14px] border-2 border-dashed border-[#D5E2D8] hover:border-[#25866B] bg-[#F8FAF8] hover:bg-[#EFF8F2]/60 transition-colors flex items-center justify-center gap-2.5 text-xs font-semibold text-[#202923]"
          >
            <Upload className="w-4 h-4 text-[#25866B]" />
            <span>Drop files here to upload</span>
          </button>
        </div>
      </div>

      {/* Upload Modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Document">
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Document Title *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Vehicle RC Copy" className="lp-input" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="lp-input">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Expiry Date (optional)</label>
              <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="lp-input" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">File (PDF, Image, Text)</label>
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="lp-input py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="lp-input" />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setUploadOpen(false)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">Save Document</button>
          </div>
        </form>
      </Modal>

      {/* AI Form Assistant Modal */}
      <Modal
        open={!!formModalDoc}
        onClose={() => setFormModalDoc(null)}
        title="AI-Assisted Form Review"
        subtitle="Review & edit extracted fields. Missing fields are never invented."
        maxWidth="max-w-xl"
      >
        <form onSubmit={submitFormForApproval} className="space-y-4">
          <div className="p-3 rounded-[12px] bg-[#EFF8F2] border border-[#BCE3CE] text-xs text-[#202923] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#25866B] shrink-0" />
            <span>Every field is editable. Submitting creates an explicit Approval Request first.</span>
          </div>
          {formFields.map((f, idx) => (
            <div key={f.key}>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[#202923]">{f.label}</label>
                <span className="text-[11px] text-[#77827B]">Source: {f.source}</span>
              </div>
              <input
                value={f.value}
                onChange={(e) => {
                  const copy = [...formFields];
                  copy[idx] = { ...copy[idx], value: e.target.value };
                  setFormFields(copy);
                }}
                placeholder="Enter value..."
                className="lp-input"
              />
            </div>
          ))}
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setFormModalDoc(null)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">Request Approval to Submit</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Document"
        message={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
