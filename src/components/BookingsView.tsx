import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  List,
  Plus,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  canPerform,
  type BookingStatus,
  type WorkspaceBootstrap,
} from '../shared/types';
import { EmptyState, formatDateId, formatDateTimeId, Modal, StatusBadge } from './ui';

export function BookingsView({
  data,
  selectedBookingId,
  onSelectBooking,
  onRefresh,
  openCreateSignal,
  onConsumeCreateSignal,
}: {
  data: WorkspaceBootstrap;
  selectedBookingId: number | null;
  onSelectBooking: (id: number | null) => void;
  onRefresh: () => Promise<void>;
  openCreateSignal: boolean;
  onConsumeCreateSignal: () => void;
}) {
  const { workspace, currentMember, bookings, assets, kits, members } = data;

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [checkinOpen, setCheckinOpen] = useState(false);
  const [extendOpen, setExtendOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedCalDate, setSelectedCalDate] = useState<Date>(() => new Date());

  // Create Booking Form
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [endDate, setEndDate] = useState(() =>
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
  );
  const [responsibleMemberId, setResponsibleMemberId] = useState<number>(currentMember.id);
  const [notes, setNotes] = useState('');
  const [pickedItems, setPickedItems] = useState<
    Array<{ itemType: 'asset' | 'kit'; assetId?: number; kitId?: number; quantityRequested: number }>
  >([]);
  const [qrAddCode, setQrAddCode] = useState('');

  // Partial Check-in state (F5)
  const [checkinQtys, setCheckinQtys] = useState<Record<number, number>>({});
  // Extend state
  const [extendDate, setExtendDate] = useState('');

  React.useEffect(() => {
    if (openCreateSignal) {
      setCreateOpen(true);
      onConsumeCreateSignal();
    }
  }, [openCreateSignal, onConsumeCreateSignal]);

  const canManageAll = canPerform(currentMember.role, 'manage_all_bookings', workspace.allowManagerAssetEdit);
  const canSelfCheckout = canPerform(currentMember.role, 'checkout_self_booking', workspace.allowManagerAssetEdit);

  const activeBooking = selectedBookingId
    ? bookings.find((b) => b.id === selectedBookingId)
    : null;

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const handleAddByQr = () => {
    const code = qrAddCode.trim().toUpperCase();
    if (!code) return;
    const foundAsset = assets.find((a) => a.assetTag.toUpperCase() === code);
    if (foundAsset) {
      if (!pickedItems.some((p) => p.itemType === 'asset' && p.assetId === foundAsset.id)) {
        setPickedItems((prev) => [
          ...prev,
          { itemType: 'asset', assetId: foundAsset.id, quantityRequested: 1 },
        ]);
      }
      setQrAddCode('');
      return;
    }
    const foundKit = kits.find((k) => k.kitTag.toUpperCase() === code);
    if (foundKit) {
      if (!pickedItems.some((p) => p.itemType === 'kit' && p.kitId === foundKit.id)) {
        setPickedItems((prev) => [
          ...prev,
          { itemType: 'kit', kitId: foundKit.id, quantityRequested: 1 },
        ]);
      }
      setQrAddCode('');
      return;
    }
    setErrorMsg(`Kode QR "${code}" tidak ditemukan.`);
  };

  const handleCreateBooking = async (reserveNow: boolean) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/bookings`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          startDate,
          endDate,
          responsibleMemberId: canManageAll ? responsibleMemberId : currentMember.id,
          notes,
          items: pickedItems,
          reserveNow,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Gagal membuat booking.');
        setBusy(false);
        return;
      }
      setCreateOpen(false);
      setTitle('');
      setNotes('');
      setPickedItems([]);
      await onRefresh();
      onSelectBooking(json.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const runBookingAction = async (
    bookingId: number,
    endpoint: string,
    payload: Record<string, unknown> = {},
  ) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/bookings/${bookingId}/${endpoint}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Aksi booking gagal dijalankan.');
        return null;
      }
      await onRefresh();
      return json;
    } finally {
      setBusy(false);
    }
  };

  const openCheckinDialog = () => {
    if (!activeBooking) return;
    const initial: Record<number, number> = {};
    for (const item of activeBooking.items) {
      const remaining = Math.max(0, item.quantityCheckedOut - item.quantityCheckedIn);
      initial[item.id] = remaining;
    }
    setCheckinQtys(initial);
    setCheckinOpen(true);
  };

  const handleConfirmCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooking) return;
    const payload = {
      items: Object.entries(checkinQtys).map(([bookingItemId, returnQty]) => ({
        bookingItemId: Number(bookingItemId),
        returnQty: Number(returnQty),
      })),
    };
    const res = await runBookingAction(activeBooking.id, 'checkin', payload);
    if (res) setCheckinOpen(false);
  };

  // Calendar calculation
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ date: Date | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ date: null });
    for (let d = 1; d <= daysInMonth; d++) cells.push({ date: new Date(year, month, d) });
    return cells;
  }, [calMonth]);

  if (activeBooking) {
    const responsible = members.find((m) => m.id === activeBooking.responsibleMemberId);
    const canOperateThisBooking =
      canManageAll ||
      (canSelfCheckout && activeBooking.responsibleMemberId === currentMember.id);

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectBooking(null)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg font-semibold text-slate-900">{activeBooking.title}</h1>
                <StatusBadge status={activeBooking.status} />
                {activeBooking.approvalStatus === 'pending' && (
                  <StatusBadge status="pending" label="Menunggu Persetujuan" />
                )}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                Penanggung jawab: <span className="font-medium text-slate-700">{responsible?.displayName ?? '-'}</span>
                <span className="mx-1.5">·</span>
                <span>
                  {formatDateTimeId(activeBooking.startDate)} – {formatDateTimeId(activeBooking.endDate)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeBooking.status === 'draft' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runBookingAction(activeBooking.id, 'reserve')}
                  className="rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
                >
                  Reserve Jadwal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runBookingAction(activeBooking.id, 'status', { status: 'cancelled' })}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                >
                  Batalkan
                </button>
              </>
            )}

            {activeBooking.status === 'reserved' && activeBooking.approvalStatus === 'pending' && canManageAll && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runBookingAction(activeBooking.id, 'approve', { decision: 'approved' })}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Setujui</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runBookingAction(activeBooking.id, 'approve', { decision: 'rejected' })}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Tolak</span>
                </button>
              </>
            )}

            {activeBooking.status === 'reserved' &&
              activeBooking.approvalStatus !== 'pending' &&
              canOperateThisBooking && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runBookingAction(activeBooking.id, 'checkout')}
                  className="rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
                >
                  Check Out Barang
                </button>
              )}

            {(activeBooking.status === 'ongoing' || activeBooking.status === 'overdue') && (
              <>
                {canOperateThisBooking && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={openCheckinDialog}
                    className="rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
                  >
                    Check In (Sebagian / Penuh)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setExtendDate(new Date(activeBooking.endDate).toISOString().slice(0, 16));
                    setExtendOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Perpanjang</span>
                </button>
              </>
            )}

            {activeBooking.status === 'complete' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runBookingAction(activeBooking.id, 'status', { status: 'archived' })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>Arsipkan</span>
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const dup = await runBookingAction(activeBooking.id, 'duplicate');
                if (dup?.id) onSelectBooking(dup.id);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Duplikasi</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Daftar Peralatan ({activeBooking.items.length} baris)
            </h2>
            {activeBooking.notes && (
              <span className="text-xs text-slate-500">Catatan: {activeBooking.notes}</span>
            )}
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {activeBooking.items.map((bi) => {
              const label =
                bi.itemType === 'kit'
                  ? kits.find((k) => k.id === bi.kitId)?.name ?? 'Kit'
                  : assets.find((a) => a.id === bi.assetId)?.name ?? 'Aset';
              const remaining = Math.max(0, bi.quantityCheckedOut - bi.quantityCheckedIn);
              return (
                <div key={bi.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-medium text-sm text-slate-900">{label}</div>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {bi.itemType === 'kit' ? 'Paket Kit' : 'Aset'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 pt-1 text-center text-xs tabular-nums">
                    <div className="rounded-lg bg-slate-50 py-1.5 px-1">
                      <div className="text-[10px] text-slate-400">Dipesan</div>
                      <div className="font-mono font-medium text-slate-900">{bi.quantityRequested}</div>
                    </div>
                    <div className="rounded-lg bg-slate-50 py-1.5 px-1">
                      <div className="text-[10px] text-slate-400">Keluar</div>
                      <div className="font-mono font-medium text-slate-900">{bi.quantityCheckedOut}</div>
                    </div>
                    <div className="rounded-lg bg-emerald-50/60 py-1.5 px-1">
                      <div className="text-[10px] text-emerald-700">Kembali</div>
                      <div className="font-mono font-medium text-emerald-700">{bi.quantityCheckedIn}</div>
                    </div>
                    <div className="rounded-lg bg-amber-50/60 py-1.5 px-1">
                      <div className="text-[10px] text-amber-700">Sisa</div>
                      <div className={`font-mono font-medium ${remaining > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
                        {remaining}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Item</th>
                  <th className="px-4 py-3">Tipe</th>
                  <th className="px-4 py-3">Dipesan</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Sudah Kembali</th>
                  <th className="px-5 py-3">Sisa Belum Kembali</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeBooking.items.map((bi) => {
                  const label =
                    bi.itemType === 'kit'
                      ? kits.find((k) => k.id === bi.kitId)?.name ?? 'Kit'
                      : assets.find((a) => a.id === bi.assetId)?.name ?? 'Aset';
                  const remaining = Math.max(0, bi.quantityCheckedOut - bi.quantityCheckedIn);
                  return (
                    <tr key={bi.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 font-medium text-slate-900">{label}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {bi.itemType === 'kit' ? 'Paket Kit' : 'Aset'}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">{bi.quantityRequested}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">{bi.quantityCheckedOut}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-emerald-700">
                        {bi.quantityCheckedIn}
                      </td>
                      <td className="px-5 py-3 font-mono tabular-nums">
                        {remaining > 0 ? (
                          <span className="font-medium text-amber-700">{remaining}</span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Partial Check-in Modal (F5) */}
        <Modal
          open={checkinOpen}
          onClose={() => setCheckinOpen(false)}
          title="Check In Peralatan"
          subtitle="Anda dapat mengembalikan sebagian barang terlebih dahulu. Booking akan otomatis Complete setelah semua barang kembali."
        >
          <form onSubmit={handleConfirmCheckin} className="space-y-4">
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {activeBooking.items.map((bi) => {
                const label =
                  bi.itemType === 'kit'
                    ? kits.find((k) => k.id === bi.kitId)?.name ?? 'Kit'
                    : assets.find((a) => a.id === bi.assetId)?.name ?? 'Aset';
                const remaining = Math.max(0, bi.quantityCheckedOut - bi.quantityCheckedIn);
                return (
                  <div key={bi.id} className="flex items-center justify-between gap-4 px-4 py-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900">{label}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        Belum kembali: {remaining} dari {bi.quantityCheckedOut}
                      </div>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={remaining}
                      disabled={remaining === 0}
                      value={checkinQtys[bi.id] ?? 0}
                      onChange={(e) =>
                        setCheckinQtys((prev) => ({
                          ...prev,
                          [bi.id]: Math.max(0, Math.min(remaining, Number(e.target.value))),
                        }))
                      }
                      className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCheckinOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white"
              >
                Konfirmasi Check In
              </button>
            </div>
          </form>
        </Modal>

        {/* Extend Modal */}
        <Modal open={extendOpen} onClose={() => setExtendOpen(false)} title="Perpanjang Jadwal Booking">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await runBookingAction(activeBooking.id, 'extend', { endDate: extendDate });
              if (res) setExtendOpen(false);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700">Tanggal Selesai Baru</label>
              <input
                type="datetime-local"
                required
                value={extendDate}
                onChange={(e) => setExtendDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExtendOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white"
              >
                Simpan Perpanjangan
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">Bookings</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Peminjaman peralatan terjadwal dengan deteksi bentrok jadwal dan check-in bertahap.
          </p>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'list' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Daftar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'calendar' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>Kalender</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#D95814] active:scale-[0.99] transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Booking</span>
          </button>
        </div>
      </div>

      {/* Status Filter Tabs (horizontally scrollable on mobile) */}
      {viewMode === 'list' && (
        <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'draft', label: 'Draft' },
              { id: 'reserved', label: 'Reserved' },
              { id: 'ongoing', label: 'Ongoing' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'complete', label: 'Complete' },
              { id: 'archived', label: 'Archived' },
              { id: 'cancelled', label: 'Cancelled' },
            ] as Array<{ id: 'all' | BookingStatus; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`border-b-2 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'border-[#EF6820] text-[#EF6820]'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {viewMode === 'calendar' ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                {calMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))
                  }
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  aria-label="Bulan sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))
                  }
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  aria-label="Bulan berikutnya"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 text-xs">
              {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((day) => (
                <div
                  key={day}
                  className="border-r last:border-r-0 border-b border-slate-200 bg-slate-50/70 px-1 py-2 font-medium text-slate-500 text-center text-[11px]"
                >
                  {day}
                </div>
              ))}
              {calendarDays.map((cell, idx) => {
                if (!cell.date) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-12 md:min-h-24 border-r border-b border-slate-100 bg-slate-50/30 p-1.5"
                    />
                  );
                }
                const dayStart = new Date(cell.date);
                dayStart.setHours(0, 0, 0, 0);
                const dayEnd = new Date(cell.date);
                dayEnd.setHours(23, 59, 59, 999);
                const dayBookings = bookings.filter(
                  (b) =>
                    !['cancelled', 'archived'].includes(b.status) &&
                    new Date(b.startDate) <= dayEnd &&
                    new Date(b.endDate) >= dayStart,
                );
                const isSelected =
                  cell.date.toDateString() === selectedCalDate.toDateString();

                return (
                  <div
                    key={cell.date.toISOString()}
                    onClick={() => setSelectedCalDate(cell.date!)}
                    className={`min-h-12 md:min-h-24 border-r border-b border-slate-100 p-1 md:p-1.5 cursor-pointer md:cursor-default transition-colors ${
                      isSelected ? 'bg-orange-50/70 md:bg-transparent' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div
                      className={`text-center md:text-right font-mono text-[11px] tabular-nums ${
                        isSelected
                          ? 'mx-auto md:mx-0 flex h-5 w-5 md:h-auto md:w-auto items-center justify-center rounded-full bg-[#EF6820] text-white md:bg-transparent md:text-slate-900 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {cell.date.getDate()}
                    </div>

                    {/* Mobile dot indicators */}
                    {dayBookings.length > 0 && (
                      <div className="mt-1 flex justify-center gap-0.5 md:hidden">
                        {dayBookings.slice(0, 3).map((b) => (
                          <span
                            key={b.id}
                            className={`h-1.5 w-1.5 rounded-full ${
                              b.status === 'overdue'
                                ? 'bg-red-500'
                                : b.status === 'ongoing'
                                  ? 'bg-[#EF6820]'
                                  : 'bg-sky-500'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Desktop event pills */}
                    <div className="hidden md:block mt-1 space-y-1">
                      {dayBookings.slice(0, 3).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onSelectBooking(b.id)}
                          className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium ${
                            b.status === 'overdue'
                              ? 'bg-red-100 text-red-800'
                              : b.status === 'ongoing'
                                ? 'bg-orange-100 text-[#C24E12]'
                                : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {b.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Selected Day Agenda */}
          <div className="md:hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-900">
              Agenda {formatDateId(selectedCalDate)}
            </div>
            {(() => {
              const s = new Date(selectedCalDate);
              s.setHours(0, 0, 0, 0);
              const e = new Date(selectedCalDate);
              e.setHours(23, 59, 59, 999);
              const list = bookings.filter(
                (b) =>
                  !['cancelled', 'archived'].includes(b.status) &&
                  new Date(b.startDate) <= e &&
                  new Date(b.endDate) >= s,
              );
              if (list.length === 0) {
                return (
                  <div className="py-6 text-center text-xs text-slate-500">
                    Tidak ada jadwal booking pada tanggal ini.
                  </div>
                );
              }
              return (
                <div className="divide-y divide-slate-100">
                  {list.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelectBooking(b.id)}
                      className="flex w-full items-center justify-between gap-3 p-3.5 text-left hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900">{b.title}</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {formatDateId(b.startDate)} – {formatDateId(b.endDate)}
                        </div>
                      </div>
                      <StatusBadge status={b.status} />
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          title="Belum ada booking pada filter ini"
          description="Buat jadwal peminjaman baru untuk mengunci ketersediaan aset atau paket kit."
          actionLabel="Buat Booking"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <>
          {/* Mobile Booking Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredBookings.map((b) => {
              const holder = members.find((m) => m.id === b.responsibleMemberId);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSelectBooking(b.id)}
                  className="w-full rounded-xl border border-slate-200/80 bg-white p-4 text-left shadow-2xs active:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-slate-900">{b.title}</div>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                    <span>{holder?.displayName ?? '-'}</span>
                    <span>·</span>
                    <span>{b.items.length} item</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 tabular-nums">
                    {formatDateId(b.startDate)} – {formatDateId(b.endDate)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Desktop Booking Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Nama Peminjaman</th>
                  <th className="px-4 py-3">Penanggung Jawab</th>
                  <th className="px-4 py-3">Waktu Mulai – Selesai</th>
                  <th className="px-4 py-3">Item</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => {
                  const holder = members.find((m) => m.id === b.responsibleMemberId);
                  return (
                    <tr
                      key={b.id}
                      onClick={() => onSelectBooking(b.id)}
                      className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-medium text-slate-900">{b.title}</td>
                      <td className="px-4 py-3 text-slate-600">{holder?.displayName ?? '-'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {formatDateId(b.startDate)} – {formatDateId(b.endDate)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">{b.items.length} item</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={b.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Create Booking Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Booking Peralatan"
        subtitle="Sistem otomatis memeriksa bentrok jadwal saat Anda melakukan Reserve."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">Nama / Keperluan Booking *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Liputan Acara Tahunan"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Waktu Mulai</label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Waktu Selesai</label>
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {canManageAll && (
            <div>
              <label className="block text-xs font-medium text-slate-700">Penanggung Jawab</label>
              <select
                value={responsibleMemberId}
                onChange={(e) => setResponsibleMemberId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Quick Add via QR tag */}
          <div className="flex gap-2">
            <input
              type="text"
              value={qrAddCode}
              onChange={(e) => setQrAddCode(e.target.value)}
              placeholder="Tambah cepat dengan kode QR (mis. SHF-CAM001 atau KIT-DOC01)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleAddByQr}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Tambah Kode
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Pilih Aset & Kit
            </label>
            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
              {kits.map((k) => {
                const picked = pickedItems.some((p) => p.itemType === 'kit' && p.kitId === k.id);
                return (
                  <label key={`kit-${k.id}`} className="flex items-center justify-between px-3 py-2 text-sm cursor-pointer">
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={picked}
                        onChange={() =>
                          setPickedItems((prev) =>
                            picked
                              ? prev.filter((p) => !(p.itemType === 'kit' && p.kitId === k.id))
                              : [...prev, { itemType: 'kit', kitId: k.id, quantityRequested: 1 }],
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
                      />
                      <span className="font-medium text-slate-900">[Kit] {k.name}</span>
                    </span>
                    <span className="font-mono text-xs text-slate-400">{k.kitTag}</span>
                  </label>
                );
              })}

              {assets.map((a) => {
                const existing = pickedItems.find((p) => p.itemType === 'asset' && p.assetId === a.id);
                return (
                  <div key={`asset-${a.id}`} className="flex items-center justify-between px-3 py-2 text-sm">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(existing)}
                        onChange={() =>
                          setPickedItems((prev) =>
                            existing
                              ? prev.filter((p) => !(p.itemType === 'asset' && p.assetId === a.id))
                              : [...prev, { itemType: 'asset', assetId: a.id, quantityRequested: 1 }],
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
                      />
                      <span className="text-slate-900">{a.name}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">{a.assetTag}</span>
                      {existing && a.trackingType === 'quantity' && (
                        <input
                          type="number"
                          min={1}
                          max={a.quantityTotal}
                          value={existing.quantityRequested}
                          onChange={(e) =>
                            setPickedItems((prev) =>
                              prev.map((p) =>
                                p.itemType === 'asset' && p.assetId === a.id
                                  ? { ...p, quantityRequested: Math.max(1, Number(e.target.value)) }
                                  : p,
                              ),
                            )
                          }
                          className="w-16 rounded border border-slate-300 px-2 py-0.5 text-xs tabular-nums"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Catatan</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={busy || !title.trim()}
              onClick={() => handleCreateBooking(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Simpan Draft
            </button>
            <button
              type="button"
              disabled={busy || !title.trim() || pickedItems.length === 0}
              onClick={() => handleCreateBooking(true)}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white hover:bg-[#D95814] disabled:opacity-50"
            >
              {busy ? 'Memeriksa...' : 'Reserve Jadwal'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
