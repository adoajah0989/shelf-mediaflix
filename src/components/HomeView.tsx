import React from 'react';
import {
  ArrowRight,
  CalendarDays,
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
    <div className="space-y-8">
      {/* Header summary */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{workspace.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {workspace.description || 'Ringkasan inventaris, pemegang barang, jadwal booking, dan status audit.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canCreateAsset && (
            <button
              type="button"
              onClick={onOpenNewAsset}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#D95814] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Aset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewBooking}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <CalendarDays className="h-4 w-4 text-slate-500" />
            <span>Buat Booking</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <QrCode className="h-4 w-4 text-[#EF6820]" />
            <span>Pindai QR</span>
          </button>
        </div>
      </div>

      {/* 4-column metric strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('assets')}
          className="text-left rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Inventaris</span>
            <Package className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{assets.length}</div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {totalUnits} total unit · {locations.length} lokasi
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assets')}
          className="text-left rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Dalam Custody</span>
            <UserCheck className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {inCustodyAssets.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {inCustodyAssets.length === 0
              ? 'Semua aset tersedia di gudang'
              : 'Peralatan sedang dipegang anggota'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('bookings')}
          className="text-left rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Booking Aktif</span>
            <CalendarDays className="h-4 w-4 text-[#EF6820]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {activeBookings.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {overdueBookings.length > 0 ? (
              <span className="font-medium text-red-600">{overdueBookings.length} melewati batas kembali</span>
            ) : (
              'Tidak ada keterlambatan'
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(activeAudits.length > 0 ? 'audits' : 'issues')}
          className="text-left rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Audit & Tindak Lanjut</span>
            <ClipboardCheck className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {activeAudits.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {openReminders.length} pengingat · {openIssues.length} kendala terbuka
          </div>
        </button>
      </div>

      {/* Main 2-column operational panels */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          {/* Active Custody & Upcoming/Ongoing Bookings */}
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Booking Berjalan & Mendatang</h2>
              <button
                type="button"
                onClick={() => onNavigate('bookings')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#EF6820] hover:underline"
              >
                <span>Lihat semua</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {activeBookings.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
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
                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900">{b.title}</div>
                        <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {holder?.displayName ?? '-'} · {formatDateId(b.startDate)} – {formatDateId(b.endDate)} ·{' '}
                          {b.items.length} item
                        </div>
                      </div>
                      <StatusBadge status={b.status} />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Items Currently in Custody */}
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Barang Sedang Dipegang (Custody)</h2>
              <button
                type="button"
                onClick={() => onNavigate('assets')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#EF6820] hover:underline"
              >
                <span>Katalog aset</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {inCustodyAssets.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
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
                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900">{asset.name}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          <span className="font-mono">{asset.assetTag}</span> · Pemegang:{' '}
                          <span className="font-medium text-slate-700">
                            {holder?.displayName ?? 'Tidak diketahui'}
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={asset.status} />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Recent Activity Feed (F8) */}
        <div className="lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Aktivitas Terbaru</h2>
            </div>
            {activityLogs.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                Belum ada catatan aktivitas.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
                {activityLogs.slice(0, 15).map((log) => (
                  <div key={log.id} className="px-5 py-3">
                    <p className="text-sm text-slate-800">{log.summary}</p>
                    <div className="mt-1 text-xs text-slate-400 tabular-nums">
                      {log.actorName} · {formatDateTimeId(log.createdAt)}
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
