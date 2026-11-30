import React, { useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202923]/25 backdrop-blur-[2px]">
      <div
        className={`w-full ${maxWidth} bg-white border border-[#E8EEE9] rounded-[18px] shadow-card overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-6 py-4 border-b border-[#E8EEE9]">
          <div>
            <h3 className="text-base font-semibold text-[#202923]">{title}</h3>
            {subtitle && <p className="text-xs text-[#77827B] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-[10px] text-[#77827B] hover:text-[#202923] hover:bg-[#F1F7F2] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = true,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3.5">
        <div className={`p-2.5 rounded-full shrink-0 ${danger ? 'bg-[#FEF2F2] text-[#DC2626]' : 'bg-[#EFF8F2] text-[#25866B]'}`}>
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-[#77827B] leading-relaxed">{message}</p>
      </div>
      <div className="flex items-center justify-end gap-2.5 mt-6">
        <button onClick={onClose} className="lp-btn-outline">
          Cancel
        </button>
        <button
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`px-4 py-2.5 rounded-[12px] text-sm font-medium text-white transition-all ${
            danger ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#25866B] hover:bg-[#1E6E58]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function DemoBadge({ isDemo }: { isDemo?: number | boolean }) {
  if (!isDemo) return null;
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F1F7F2] text-[#77827B] border border-[#E8EEE9]">
      Sample
    </span>
  );
}
