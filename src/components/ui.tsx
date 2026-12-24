import React, { useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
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
    classes: 'text-emerald-700',
    icon: CheckCircle2,
  },
  in_custody: {
    label: 'In custody',
    classes: 'text-amber-700',
    icon: UserCheck,
  },
  maintenance: {
    label: 'Perawatan',
    classes: 'text-slate-600',
    icon: Wrench,
  },
  retired: {
    label: 'Dihentikan',
    classes: 'text-slate-400',
    icon: PauseCircle,
  },
  draft: {
    label: 'Draft',
    classes: 'text-slate-500',
    icon: Clock,
  },
  reserved: {
    label: 'Reserved',
    classes: 'text-sky-700',
    icon: CheckCircle2,
  },
  ongoing: {
    label: 'Ongoing',
    classes: 'text-[#C24E12]',
    icon: Clock,
  },
  overdue: {
    label: 'Overdue',
    classes: 'text-red-700',
    icon: AlertCircle,
  },
  complete: {
    label: 'Complete',
    classes: 'text-emerald-700',
    icon: CheckCircle2,
  },
  completed: {
    label: 'Completed',
    classes: 'text-emerald-700',
    icon: CheckCircle2,
  },
  archived: {
    label: 'Archived',
    classes: 'text-slate-500',
    icon: PauseCircle,
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'text-slate-400',
    icon: XCircle,
  },
  pending: {
    label: 'Pending',
    classes: 'text-amber-700',
    icon: Clock,
  },
  active: {
    label: 'Active',
    classes: 'text-[#C24E12]',
    icon: Clock,
  },
  found: {
    label: 'Found',
    classes: 'text-emerald-700',
    icon: CheckCircle2,
  },
  missing: {
    label: 'Missing',
    classes: 'text-red-700',
    icon: XCircle,
  },
  unexpected: {
    label: 'Unexpected',
    classes: 'text-violet-700',
    icon: ShieldAlert,
  },
  open: {
    label: 'Open',
    classes: 'text-amber-700',
    icon: AlertCircle,
  },
  in_progress: {
    label: 'Diproses',
    classes: 'text-sky-700',
    icon: Clock,
  },
  resolved: {
    label: 'Selesai',
    classes: 'text-emerald-700',
    icon: CheckCircle2,
  },
  dismissed: {
    label: 'Diabaikan',
    classes: 'text-slate-500',
    icon: XCircle,
  },
  approved: {
    label: 'Disetujui',
    classes: 'text-emerald-700',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Ditolak',
    classes: 'text-red-700',
    icon: XCircle,
  },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const meta = STATUS_META[status] ?? {
    label: status,
    classes: 'text-slate-600',
    icon: Clock,
  };
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label ?? meta.label}</span>
    </span>
  );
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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 px-6 py-4">
          <div>
            <h2 className="text-base font-medium text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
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
    <div className="flex flex-col items-center justify-center border-y border-slate-200/80 py-14 px-6 text-center">
      <h3 className="text-sm font-medium text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-slate-500 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#EF6820] px-4 py-2 text-xs font-medium text-white hover:bg-[#D95814] transition-colors"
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
