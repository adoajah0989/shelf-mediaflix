import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Boxes,
  CalendarDays,
  ClipboardCheck,
  Layers,
  Package,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ActivityLog } from '../shared/types';
import {
  ACTIVITY_CATEGORY_ORDER,
  getActivityCategory,
  type ActivityCategoryKey,
} from '../shared/activity';
import { formatDateTimeId } from './ui';

type CategoryMeta = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconWrap: string;
  chipActive: string;
  dot: string;
};

const CATEGORY_META: Record<ActivityCategoryKey, CategoryMeta> = {
  asset: {
    label: 'Data Aset',
    icon: Package,
    iconWrap: 'bg-brand-50 text-brand-600 ring-brand-100',
    chipActive: 'border-brand-300 bg-brand-50 text-brand-700',
    dot: 'bg-brand-500',
  },
  stock: {
    label: 'Stok',
    icon: Boxes,
    iconWrap: 'bg-teal-50 text-teal-700 ring-teal-600/15',
    chipActive: 'border-teal-300 bg-teal-50 text-teal-700',
    dot: 'bg-teal-500',
  },
  custody: {
    label: 'Custody',
    icon: UserCheck,
    iconWrap: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
    chipActive: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  kit: {
    label: 'Kit',
    icon: Layers,
    iconWrap: 'bg-violet-50 text-violet-700 ring-violet-600/15',
    chipActive: 'border-violet-300 bg-violet-50 text-violet-700',
    dot: 'bg-violet-500',
  },
  booking: {
    label: 'Booking',
    icon: CalendarDays,
    iconWrap: 'bg-sky-50 text-sky-700 ring-sky-600/15',
    chipActive: 'border-sky-300 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
  },
  audit: {
    label: 'Audit',
    icon: ClipboardCheck,
    iconWrap: 'bg-indigo-50 text-indigo-700 ring-indigo-600/15',
    chipActive: 'border-indigo-300 bg-indigo-50 text-indigo-700',
    dot: 'bg-indigo-500',
  },
  reminder: {
    label: 'Pengingat',
    icon: Bell,
    iconWrap: 'bg-amber-50 text-amber-700 ring-amber-600/15',
    chipActive: 'border-amber-300 bg-amber-50 text-amber-700',
    dot: 'bg-amber-500',
  },
  issue: {
    label: 'Kendala',
    icon: AlertTriangle,
    iconWrap: 'bg-red-50 text-red-700 ring-red-600/15',
    chipActive: 'border-red-300 bg-red-50 text-red-700',
    dot: 'bg-red-500',
  },
  team: {
    label: 'Tim',
    icon: Users,
    iconWrap: 'bg-cyan-50 text-cyan-700 ring-cyan-600/15',
    chipActive: 'border-cyan-300 bg-cyan-50 text-cyan-700',
    dot: 'bg-cyan-500',
  },
  workspace: {
    label: 'Workspace',
    icon: Settings,
    iconWrap: 'bg-slate-100 text-slate-600 ring-slate-300/60',
    chipActive: 'border-slate-300 bg-slate-100 text-slate-700',
    dot: 'bg-slate-500',
  },
  other: {
    label: 'Lainnya',
    icon: Activity,
    iconWrap: 'bg-slate-100 text-slate-600 ring-slate-300/60',
    chipActive: 'border-slate-300 bg-slate-100 text-slate-700',
    dot: 'bg-slate-400',
  },
};

export function ActivityFeed({
  logs,
  emptyMessage = 'Belum ada aktivitas tercatat.',
  compact = false,
}: {
  logs: ActivityLog[];
  emptyMessage?: string;
  compact?: boolean;
}) {
  const [selected, setSelected] = useState<ActivityCategoryKey | 'all'>('all');

  const counts = useMemo(() => {
    const result: Partial<Record<ActivityCategoryKey, number>> = {};
    for (const log of logs) {
      const key = getActivityCategory(log);
      result[key] = (result[key] ?? 0) + 1;
    }
    return result;
  }, [logs]);

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
          <Activity className="h-4 w-4" />
        </span>
        <p className="text-xs text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  const available = ACTIVITY_CATEGORY_ORDER.filter((key) => (counts[key] ?? 0) > 0);
  const active: ActivityCategoryKey | 'all' =
    selected !== 'all' && (counts[selected] ?? 0) > 0 ? selected : 'all';

  const groups = available
    .filter((key) => active === 'all' || key === active)
    .map((key) => ({
      key,
      meta: CATEGORY_META[key],
      items: logs.filter((log) => getActivityCategory(log) === key),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="space-y-4">
      {/* Category filter chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSelected('all')}
          aria-pressed={active === 'all'}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            active === 'all'
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
          }`}
        >
          <span>Semua</span>
          <span className="tabular-nums opacity-70">{logs.length}</span>
        </button>
        {available.map((key) => {
          const meta = CATEGORY_META[key];
          const Icon = meta.icon;
          const isActive = active === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                isActive
                  ? meta.chipActive
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3 w-3" />
              <span>{meta.label}</span>
              <span className="tabular-nums opacity-70">{counts[key] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {/* Categorized sections */}
      <div className="space-y-4">
        {groups.map((group, index) => {
          const Icon = group.meta.icon;
          return (
            <section
              key={group.key}
              className={index > 0 ? 'border-t border-slate-100 pt-4' : undefined}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ring-1 ${group.meta.iconWrap}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  {group.meta.label}
                </h3>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 tabular-nums">
                  {group.items.length}
                </span>
                <span className="h-px flex-1 bg-slate-100" />
              </div>

              <ul className="mt-2 space-y-0.5">
                {group.items.map((log) => (
                  <li
                    key={log.id}
                    className={`flex items-start gap-3 rounded-xl px-2 transition-colors hover:bg-slate-50/80 ${
                      compact ? 'py-2' : 'py-2.5'
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${group.meta.dot}`}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] leading-snug text-slate-800">{log.summary}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-400 tabular-nums">
                        <span className="font-medium text-slate-500">{log.actorName}</span>
                        <span aria-hidden>·</span>
                        <span>{formatDateTimeId(log.createdAt)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
