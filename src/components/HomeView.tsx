import React from 'react';
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Package,
  Plus,
  QrCode,
  UserCheck,
} from 'lucide-react';
import { canPerform, type WorkspaceBootstrap } from '../shared/types';
import { formatDateId, formatDateTimeId, StatusBadge, type NavSection } from './ui';

export function HomeView({
  data,
  onNavigate,
  onSelectAsset,
  onSelectBooking,
  onOpenNewAsset,
  onOpenNewBooking,
}: {
  data: WorkspaceBootstrap;
  onNavigate: (section: NavSection) => void;
  onSelectAsset: (assetId: number) => void;
  onSelectBooking: (bookingId: number) => void;
  onOpenNewAsset: () => void;
  onOpenNewBooking: () => void;
}) {
  const { workspace, currentMember, assets, bookings, audits, reminders, issues, members, locations, activityLogs } =
    data;

  const totalUnits = assets.reduce((sum, a) => sum + a.quantityTotal, 0);
  const inCustodyAssets = assets.filter((a) => a.status === 'in_custody');
  const activeBookings = bookings.filter((b) => ['reserved', 'ongoing', 'overdue'].includes(b.status));
  const overdueBookings = bookings.filter((b) => b.status === 'overdue');
  const openReminders = reminders.filter((r) => r.status === 'open');
  const openIssues = issues.filter((i) => i.status !== 'resolved');
  const activeAudits = audits.filter((a) => a.status === 'active');

  const canCreateAsset = canPerform(
    currentMember.role,
    'create_asset',
    workspace.allowManagerAssetEdit,
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header summary */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600">
            Ringkasan Workspace
          </p>
          <h1 className="mt-1 text-[26px] leading-tight sm:text-3xl font-semibold tracking-tight text-slate-900">
            {workspace.name}
          </h1>
          <p className="mt-1.5 max-w-xl text-xs sm:text-sm leading-relaxed text-slate-500">
            {workspace.description || 'Ringkasan inventaris, pemegang barang, jadwal booking, dan status audit.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="sm:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-card active:bg-slate-50 whitespace-nowrap"
          >
            <QrCode className="h-3.5 w-3.5 text-brand-600" />
            <span>Pindai QR</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewBooking}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-card hover:border-slate-300 hover:shadow active:scale-[0.99] transition-all whitespace-nowrap"
          >
            <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
            <span>Buat Booking</span>
          </button>
          {canCreateAsset && (
            <button
              type="button"
              onClick={onOpenNewAsset}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-brand-500 to-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-brand hover:brightness-105 active:scale-[0.99] transition-all whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Aset</span>
            </button>
          )}
        </div>
      </div>

      {/* 2x2 on Mobile, 4-column on PC metric cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('assets')}
          className="group rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 text-left shadow-card hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-elevated active:scale-[0.99] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Total Inventaris</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none sm:text-[32px] font-semibold tracking-tight text-slate-900 tabular-nums">
            {assets.length}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-500 tabular-nums truncate">
            {totalUnits} unit · {locations.length} lokasi
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assets')}
          className="group rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 text-left shadow-card hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-elevated active:scale-[0.99] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Dalam Custody</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-600/15">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none sm:text-[32px] font-semibold tracking-tight text-slate-900 tabular-nums">
            {inCustodyAssets.length}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-500 truncate">
            {inCustodyAssets.length === 0 ? 'Semua tersedia' : 'Sedang dipegang anggota'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('bookings')}
          className="group rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 text-left shadow-card hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-elevated active:scale-[0.99] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Booking Aktif</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
              <CalendarDays className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none sm:text-[32px] font-semibold tracking-tight text-slate-900 tabular-nums">
            {activeBookings.length}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-500 tabular-nums truncate">
            {overdueBookings.length > 0 ? (
              <span className="font-medium text-red-600">{overdueBookings.length} terlambat</span>
            ) : (
              'Jadwal berjalan lancar'
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(activeAudits.length > 0 ? 'audits' : 'issues')}
          className="group rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 text-left shadow-card hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-elevated active:scale-[0.99] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">Audit & Kendala</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-600/15">
              <ClipboardCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none sm:text-[32px] font-semibold tracking-tight text-slate-900 tabular-nums">
            {activeAudits.length}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-500 tabular-nums truncate">
            {openReminders.length} pengingat · {openIssues.length} kendala
          </div>
        </button>
      </div>

      {/* Main 2-column sections */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          {/* Active & Upcoming Bookings */}
          <section className="rounded-2xl border border-slate-200/80 bg-white shadow-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">Booking Berjalan & Mendatang</h2>
              <button
                type="button"
                onClick={() => onNavigate('bookings')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline whitespace-nowrap"
              >
                <span>Lihat semua</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {activeBookings.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-500">
                Belum ada booking aktif atau terjadwal.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeBookings.slice(0, 5).map((b) => {
                  const holder = members.find((m) => m.id === b.responsibleMemberId);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelectBooking(b.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 text-left hover:bg-slate-50/80 active:bg-slate-100/60 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900">{b.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                          <span>{holder?.displayName ?? '-'}</span>
                          <span className="text-slate-300">·</span>
                          <span>
                            {formatDateId(b.startDate)} – {formatDateId(b.endDate)}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span>{b.items.length} item</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={b.status} />
                        <ChevronRight className="h-4 w-4 text-slate-300 hidden sm:block" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Items Currently in Custody */}
          <section className="rounded-2xl border border-slate-200/80 bg-white shadow-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">Barang Sedang Dipegang</h2>
              <button
                type="button"
                onClick={() => onNavigate('assets')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline whitespace-nowrap"
              >
                <span>Katalog aset</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {inCustodyAssets.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-500">
                Tidak ada barang yang sedang berada di luar gudang.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {inCustodyAssets.slice(0, 5).map((asset) => {
                  const holder = members.find((m) => m.id === asset.custodyMemberId);
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => onSelectAsset(asset.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 text-left hover:bg-slate-50/80 active:bg-slate-100/60 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900">{asset.name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          <span className="font-mono text-slate-600">{asset.assetTag}</span>
                          <span className="text-slate-300">·</span>
                          <span className="truncate">
                            Pemegang:{' '}
                            <span className="font-medium text-slate-700">
                              {holder?.displayName ?? 'Tidak diketahui'}
                            </span>
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={asset.status} />
                        <ChevronRight className="h-4 w-4 text-slate-300 hidden sm:block" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Recent Activity Feed */}
        <div className="lg:col-span-5">
          <section className="rounded-2xl border border-slate-200/80 bg-white shadow-card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">Aktivitas Terbaru</h2>
            </div>
            {activityLogs.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-500">
                Belum ada catatan aktivitas.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto px-4 sm:px-5">
                {activityLogs.slice(0, 15).map((log) => (
                  <div key={log.id} className="py-3.5 flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 ring-1 ring-brand-100">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] leading-snug text-slate-800">{log.summary}</p>
                      <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                        {log.actorName} · {formatDateTimeId(log.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
