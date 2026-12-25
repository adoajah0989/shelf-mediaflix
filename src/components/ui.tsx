import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  Clock,
  Inbox,
  PauseCircle,
  ShieldAlert,
  UserCheck,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';

export type NavSection =
  | 'home'
  | 'assets'
  | 'asset_detail'
  | 'kits'
  | 'kit_detail'
  | 'bookings'
  | 'booking_detail'
  | 'audits'
  | 'audit_detail'
  | 'reminders'
  | 'issues'
  | 'reports'
  | 'categories'
  | 'tags'
  | 'locations'
  | 'team'
  | 'settings'
  | 'scanner';

const STATUS_META: Record<
  string,
  { label: string; classes: string; icon: React.ComponentType<{ className?: string }> }
> = {
  available: {
    label: 'Available',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    icon: CheckCircle2,
  },
  in_custody: {
    label: 'In custody',
    classes: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
    icon: UserCheck,
  },
  maintenance: {
    label: 'Perawatan',
    classes: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/20',
    icon: Wrench,
  },
  retired: {
    label: 'Dihentikan',
    classes: 'bg-slate-100 text-slate-500 ring-1 ring-inset ring-slate-400/20',
    icon: PauseCircle,
  },
  draft: {
    label: 'Draft',
    classes: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-400/20',
    icon: Clock,
  },
  reserved: {
    label: 'Reserved',
    classes: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20',
    icon: CheckCircle2,
  },
  ongoing: {
    label: 'Ongoing',
    classes: 'bg-orange-50 text-[#C24E12] ring-1 ring-inset ring-[#EF6820]/25',
    icon: Clock,
  },
  overdue: {
    label: 'Overdue',
    classes: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20',
    icon: AlertCircle,
  },
  complete: {
    label: 'Complete',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    icon: CheckCircle2,
  },
  completed: {
    label: 'Completed',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    icon: CheckCircle2,
  },
  archived: {
    label: 'Archived',
    classes: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-400/20',
    icon: PauseCircle,
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-slate-100 text-slate-500 ring-1 ring-inset ring-slate-400/20',
    icon: XCircle,
  },
  pending: {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
    icon: Clock,
  },
  active: {
    label: 'Active',
    classes: 'bg-orange-50 text-[#C24E12] ring-1 ring-inset ring-[#EF6820]/25',
    icon: Clock,
  },
  found: {
    label: 'Found',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    icon: CheckCircle2,
  },
  missing: {
    label: 'Missing',
    classes: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20',
    icon: XCircle,
  },
  unexpected: {
    label: 'Unexpected',
    classes: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-600/20',
    icon: ShieldAlert,
  },
  open: {
    label: 'Open',
    classes: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
    icon: AlertCircle,
  },
  in_progress: {
    label: 'Diproses',
    classes: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20',
    icon: Clock,
  },
  resolved: {
    label: 'Selesai',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    icon: CheckCircle2,
  },
  dismissed: {
    label: 'Diabaikan',
    classes: 'bg-slate-100 text-slate-500 ring-1 ring-inset ring-slate-400/20',
    icon: XCircle,
  },
  approved: {
    label: 'Disetujui',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Ditolak',
    classes: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20',
    icon: XCircle,
  },
};

export function BrandMark({
  tone = 'onLight',
  showLabel = true,
}: {
  tone?: 'onLight' | 'onDark';
  showLabel?: boolean;
}) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-brand">
        <Boxes className="h-[18px] w-[18px]" />
      </span>
      {showLabel && (
        <span
          className={`text-[15px] font-semibold tracking-tight ${
            tone === 'onDark' ? 'text-white' : 'text-slate-900'
          }`}
        >
          Shelf
        </span>
      )}
    </span>
  );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const meta = STATUS_META[status] ?? {
    label: status,
    classes: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-400/20',
    icon: Clock,
  };
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] leading-none font-semibold whitespace-nowrap ${meta.classes}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{label ?? meta.label}</span>
    </span>
  );
}

/* Modal stack lives at module scope so scroll-lock and Escape behave correctly
   even when several dialogs are open or when dialogs are portaled to <body>. */
const modalStack: string[] = [];
let savedBodyOverflow = '';
let savedBodyPaddingRight = '';

function lockBodyScroll() {
  if (modalStack.length === 1) {
    const body = document.body;
    savedBodyOverflow = body.style.overflow;
    savedBodyPaddingRight = body.style.paddingRight;
    // Compensate for the disappearing scrollbar so the page doesn't jump.
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
    body.style.overflow = 'hidden';
  }
}

function unlockBodyScroll() {
  if (modalStack.length === 0) {
    document.body.style.overflow = savedBodyOverflow;
    document.body.style.paddingRight = savedBodyPaddingRight;
  }
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  // Keep the latest onClose in a ref: parents pass inline arrows, and we must not
  // re-run the open/close effect (which would steal focus) on every parent render.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalStack.push(titleId);
    lockBodyScroll();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalStack[modalStack.length - 1] === titleId) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);

    // Wait a frame so the panel exists and is painted before focusing it.
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 0);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      const idx = modalStack.indexOf(titleId);
      if (idx >= 0) modalStack.splice(idx, 1);
      unlockBodyScroll();
      const previous = restoreFocusRef.current;
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [open, titleId]);

  if (!open) return null;

  const overlay = (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      // Use mousedown on the backdrop itself: a drag that starts inside the
      // dialog and ends outside will no longer close the modal accidentally.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`animate-modal-in flex w-full ${maxWidth} max-h-[92dvh] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-slate-900/10 outline-none sm:rounded-2xl`}
      >
        {/* Mobile drag handle indicator */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
          <div className="h-1 w-10 rounded-full bg-slate-300" />
        </div>

        <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 bg-gradient-to-b from-slate-50/90 to-transparent px-5 py-3.5 sm:px-6 sm:py-4 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[17px] font-semibold tracking-tight text-slate-900">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* min-h-0 is required so this flex child can shrink and scroll instead of
            overflowing the viewport on small screens. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-safe sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );

  // Portal to <body>: ancestors with transform/overflow/filter (page transition
  // wrappers, cards, sticky headers) can then never trap or clip the dialog.
  return createPortal(overlay, document.body);
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-gradient-to-b from-white to-slate-50 py-14 px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 shadow-sm mb-3.5">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold tracking-tight text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-brand-500 to-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-brand hover:brightness-105 active:scale-[0.99] transition-all"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function formatDateId(value: string | Date | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeId(value: string | Date | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCurrency(amount: number | null | undefined, currency = 'IDR'): string {
  if (amount === null || amount === undefined) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: currency || 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
