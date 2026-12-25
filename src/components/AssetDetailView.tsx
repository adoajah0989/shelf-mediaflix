import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  Boxes,
  Camera,
  Edit3,
  Package,
  QrCode,
  Trash2,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  canPerform,
  type StockMovementType,
  type WorkspaceBootstrap,
} from '../shared/types';
import { ActivityFeed } from './ActivityFeed';
import { AssetPhotoPicker } from './AssetPhotoPicker';
import { PrintableQrLabel, QrCodeGraphic } from './QrCodeView';
import { formatCurrency, formatDateId, formatDateTimeId, Modal, StatusBadge } from './ui';

type DetailTab = 'overview' | 'activity' | 'bookings' | 'reminders' | 'stock';

const MOVEMENT_LABELS: Record<StockMovementType, string> = {
  initial: 'Stok Awal',
  restock: 'Restock (Tambah)',
  checkout: 'Keluar',
  return: 'Kembali',
  transfer: 'Pindah Lokasi',
  adjustment: 'Penyesuaian',
  lost: 'Hilang',
  damaged: 'Rusak',
  consumable: 'Habis Pakai',
};

export function AssetDetailView({
  assetId,
  data,
  onBack,
  onRefresh,
  onSelectBooking,
}: {
  assetId: number;
  data: WorkspaceBootstrap;
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onSelectBooking: (id: number) => void;
}) {
  const { workspace, currentMember, assets, categories, locations, tags, assetModels, members, bookings, reminders, issues, activityLogs, stockMovements } =
    data;

  const asset = assets.find((a) => a.id === assetId);
  const [tab, setTab] = useState<DetailTab>('overview');
  const [custodyOpen, setCustodyOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [stockOpen, setStockOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Custody form
  const [custodyMemberId, setCustodyMemberId] = useState<number>(currentMember.id);

  // Edit form
  const [editName, setEditName] = useState(asset?.name ?? '');
  const [editStatus, setEditStatus] = useState<string>(asset?.status ?? 'available');
  const [editLocationId, setEditLocationId] = useState<string>(String(asset?.locationId ?? ''));
  const [editPhotoUrl, setEditPhotoUrl] = useState(asset?.photoUrl ?? '');
  const [editDesc, setEditDesc] = useState(asset?.description ?? '');
  const [photoDraft, setPhotoDraft] = useState(asset?.photoUrl ?? '');

  // Stock form
  const [movementType, setMovementType] = useState<StockMovementType>('restock');
  const [stockQty, setStockQty] = useState(1);
  const [stockDelta, setStockDelta] = useState(0);
  const [stockNote, setStockNote] = useState('');
  const [newLocId, setNewLocId] = useState('');

  // Issue form
  const [issueTitle, setIssueTitle] = useState('');
  const [issueSeverity, setIssueSeverity] = useState('medium');
  const [issueDesc, setIssueDesc] = useState('');

  if (!asset) {
    return (
      <div className="border-y border-slate-200 py-12 text-center">
        <p className="text-sm text-slate-600">Aset tidak ditemukan atau telah dihapus.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white"
        >
          Kembali ke Daftar Aset
        </button>
      </div>
    );
  }

  const category = categories.find((c) => c.id === asset.categoryId);
  const location = locations.find((l) => l.id === asset.locationId);
  const model = assetModels.find((m) => m.id === asset.assetModelId);
  const custodyHolder = members.find((m) => m.id === asset.custodyMemberId);
  const assetTags = tags.filter((t) => asset.tagIds.includes(t.id));

  const canManageCustody = canPerform(currentMember.role, 'manage_all_custody', workspace.allowManagerAssetEdit);
  const canSelfCustody = canPerform(currentMember.role, 'self_custody', workspace.allowManagerAssetEdit);
  const canEdit = canPerform(currentMember.role, 'edit_asset', workspace.allowManagerAssetEdit);
  const canDelete = canPerform(currentMember.role, 'delete_asset', workspace.allowManagerAssetEdit);

  const assetBookings = bookings.filter((b) =>
    b.items.some((it) => it.itemType === 'asset' && it.assetId === asset.id),
  );
  const assetReminders = reminders.filter((r) => r.assetId === asset.id);
  const assetIssues = issues.filter((i) => i.assetId === asset.id);
  const assetActivities = activityLogs.filter(
    (l) => (l.entityType === 'asset' || l.entityType === 'custody') && l.entityId === asset.id,
  );
  const assetMovements = stockMovements.filter((m) => m.assetId === asset.id);

  const handleAssignCustody = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/${asset.id}/custody`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'assign',
          memberId: canManageCustody ? custodyMemberId : currentMember.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) setErrorMsg(json.error || 'Gagal menyerahkan custody.');
      else {
        setCustodyOpen(false);
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseCustody = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/${asset.id}/custody`, {
        method: 'POST',
        body: JSON.stringify({ action: 'release' }),
      });
      const json = await res.json();
      if (!res.ok) setErrorMsg(json.error || 'Gagal melepaskan custody.');
      else await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleEditAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/${asset.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName,
          status: editStatus,
          locationId: editLocationId ? Number(editLocationId) : null,
          photoUrl: editPhotoUrl,
          description: editDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok) setErrorMsg(json.error || 'Gagal memperbarui aset.');
      else {
        setEditOpen(false);
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/${asset.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ photoUrl: photoDraft }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setErrorMsg(json.error || 'Gagal memperbarui foto aset.');
      else {
        setPhotoOpen(false);
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAsset = async () => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/${asset.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await onRefresh();
        onBack();
      } else {
        const j = await res.json();
        setErrorMsg(j.error || 'Gagal menghapus aset.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStockMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/${asset.id}/stock`, {
        method: 'POST',
        body: JSON.stringify({
          movementType,
          quantity: stockQty,
          signedDelta: stockDelta,
          note: stockNote,
          newLocationId: newLocId ? Number(newLocId) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) setErrorMsg(json.error || 'Gagal mencatat stok.');
      else {
        setStockOpen(false);
        setStockNote('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/issues`, {
        method: 'POST',
        body: JSON.stringify({
          assetId: asset.id,
          title: issueTitle,
          severity: issueSeverity,
          description: issueDesc,
        }),
      });
      if (res.ok) {
        setIssueOpen(false);
        setIssueTitle('');
        setIssueDesc('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Back + Status + Action Menu (§6.2) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            aria-label="Kembali"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-semibold text-slate-900">{asset.name}</h1>
              <StatusBadge status={asset.status} />
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-700">{asset.assetTag}</span>
              {asset.serialNumber && (
                <>
                  <span className="mx-1.5">·</span>
                  <span className="font-mono">SN {asset.serialNumber}</span>
                </>
              )}
              <span className="mx-1.5">·</span>
              <span>{asset.trackingType === 'quantity' ? 'Stok Berjumlah' : 'Barang Satuan'}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {asset.trackingType === 'individual' &&
            asset.status === 'available' &&
            (canManageCustody || canSelfCustody) && (
              <button
                type="button"
                onClick={() => {
                  setCustodyMemberId(currentMember.id);
                  setCustodyOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
              >
                <UserCheck className="h-4 w-4" />
                <span>{canManageCustody ? 'Serahkan Custody' : 'Ambil Custody'}</span>
              </button>
            )}

          {asset.trackingType === 'individual' &&
            asset.status === 'in_custody' &&
            (canManageCustody || (canSelfCustody && asset.custodyMemberId === currentMember.id)) && (
              <button
                type="button"
                disabled={busy}
                onClick={handleReleaseCustody}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <UserMinus className="h-4 w-4" />
                <span>Lepaskan Custody</span>
              </button>
            )}

          {asset.trackingType === 'quantity' && (canEdit || canManageCustody) && (
            <button
              type="button"
              onClick={() => setStockOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
            >
              <ArrowRightLeft className="h-4 w-4" />
              <span>Catat Stok</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4 text-[#EF6820]" />
            <span>Label QR</span>
          </button>

          <button
            type="button"
            onClick={() => setIssueOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>Lapor Masalah</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditName(asset.name);
                setEditStatus(asset.status);
                setEditLocationId(String(asset.locationId ?? ''));
                setEditPhotoUrl(asset.photoUrl ?? '');
                setEditDesc(asset.description ?? '');
                setEditOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Ubah</span>
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteAsset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Detail Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {(
          [
            { id: 'overview', label: 'Ringkasan' },
            { id: 'activity', label: `Aktivitas (${assetActivities.length})` },
            { id: 'bookings', label: `Booking (${assetBookings.length})` },
            { id: 'reminders', label: `Pengingat & Kendala (${assetReminders.length + assetIssues.length})` },
            ...(asset.trackingType === 'quantity'
              ? [{ id: 'stock' as const, label: `Pergerakan Stok (${assetMovements.length})` }]
              : []),
          ] as Array<{ id: DetailTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'border-[#EF6820] text-[#EF6820]'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xs">
              <div className="grid gap-6 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <div className="relative overflow-hidden rounded-xl">
                    {asset.photoUrl ? (
                      <img
                        src={asset.photoUrl}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[4/3] rounded-xl border border-slate-200 object-cover bg-slate-100"
                      />
                    ) : (
                      <div className="flex w-full aspect-[4/3] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
                        <Package className="h-8 w-8" />
                        <span className="mt-2 text-xs">Tidak ada foto</span>
                      </div>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoDraft(asset.photoUrl ?? '');
                          setErrorMsg('');
                          setPhotoOpen(true);
                        }}
                        className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-2.5 py-1.5 text-[11px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-slate-950/90"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>{asset.photoUrl ? 'Ganti Foto' : 'Tambah Foto'}</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="sm:col-span-7 space-y-4">
                  <div>
                    <div className="text-xs font-medium text-slate-400">Deskripsi</div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                      {asset.description || 'Belum ada deskripsi untuk aset ini.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
                    <div>
                      <div className="text-xs text-slate-400">Kategori</div>
                      <div className="mt-0.5 font-medium text-slate-900">{category?.name ?? '-'}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Lokasi</div>
                      <div className="mt-0.5 font-medium text-slate-900">{location?.name ?? '-'}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Model Aset</div>
                      <div className="mt-0.5 font-medium text-slate-900">{model?.name ?? '-'}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Pemegang Custody</div>
                      <div className="mt-0.5 font-medium text-slate-900">
                        {custodyHolder ? custodyHolder.displayName : 'Tersedia di lokasi'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Harga Beli</div>
                      <div className="mt-0.5 font-medium text-slate-900 tabular-nums">
                        {formatCurrency(asset.purchasePrice, workspace.defaultCurrency)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Tanggal Pembelian</div>
                      <div className="mt-0.5 font-medium text-slate-900 tabular-nums">
                        {asset.purchaseDate ? formatDateId(asset.purchaseDate) : '-'}
                      </div>
                    </div>
                  </div>

                  {assetTags.length > 0 && (
                    <div className="pt-3 border-t border-slate-100">
                      <div className="text-xs text-slate-400">Tags</div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {assetTags.map((t) => (
                          <span
                            key={t.id}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                          >
                            {t.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Custom Fields */}
            {Object.keys(asset.customFields).length > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xs">
                <h2 className="text-sm font-semibold text-slate-900">Kolom Tambahan</h2>
                <div className="mt-4 grid gap-4 grid-cols-2 sm:grid-cols-3">
                  {Object.entries(asset.customFields).map(([k, v]) => (
                    <div key={k}>
                      <div className="text-xs text-slate-400">{k}</div>
                      <div className="mt-0.5 text-sm font-medium text-slate-900">
                        {typeof v === 'boolean' ? (v ? 'Ya' : 'Tidak') : String(v)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right QR & Stock column */}
          <div className="lg:col-span-4 space-y-6">
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col items-center text-center">
              <QrCodeGraphic value={`shelf://tag/${asset.assetTag}`} size={148} />
              <div className="mt-3 font-mono text-sm font-semibold text-slate-900">{asset.assetTag}</div>
              <p className="mt-1 text-xs text-slate-500">
                Pindai QR ini dari menu QR Scanner untuk membuka detail aset secara instan.
              </p>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="mt-4 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Pratinjau & Cetak Label
              </button>
            </div>

            {asset.trackingType === 'quantity' && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Boxes className="h-4 w-4 text-[#EF6820]" />
                  <span>Ringkasan Stok</span>
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">Tersedia</span>
                  <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                    {asset.quantityAvailable}{' '}
                    <span className="text-sm font-normal text-slate-400">/ {asset.quantityTotal}</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5">
          <ActivityFeed
            logs={assetActivities}
            emptyMessage="Belum ada aktivitas tercatat untuk aset ini."
          />
        </div>
      )}

      {tab === 'bookings' && (
        <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs divide-y divide-slate-100">
          {assetBookings.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Aset ini belum pernah masuk jadwal booking.
            </div>
          ) : (
            assetBookings.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBooking(b.id)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{b.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {formatDateId(b.startDate)} – {formatDateId(b.endDate)}
                  </div>
                </div>
                <StatusBadge status={b.status} />
              </button>
            ))
          )}
        </div>
      )}

      {tab === 'reminders' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 px-4 py-3">
              Pengingat
            </h3>
            <div className="divide-y divide-slate-100">
              {assetReminders.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">Tidak ada pengingat.</p>
              ) : (
                assetReminders.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{r.title}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        Jatuh tempo: {formatDateId(r.dueDate)}
                      </div>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 px-4 py-3">
              Laporan Kendala
            </h3>
            <div className="divide-y divide-slate-100">
              {assetIssues.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">Tidak ada kendala dilaporkan.</p>
              ) : (
                assetIssues.map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{i.title}</div>
                      <div className="text-xs text-slate-500">Prioritas: {i.severity}</div>
                    </div>
                    <StatusBadge status={i.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'stock' && (
        <>
          {/* Mobile stock cards */}
          <div className="md:hidden space-y-2.5">
            {assetMovements.map((m) => (
              <div key={m.id} className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {MOVEMENT_LABELS[m.movementType] ?? m.movementType}
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta} → {m.quantityAfter}
                  </span>
                </div>
                {m.note && <p className="mt-1 text-xs text-slate-600">{m.note}</p>}
                <div className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                  {m.performedByName} · {formatDateTimeId(m.createdAt)}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop stock table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3">Jenis Pergerakan</th>
                  <th className="px-4 py-3">Perubahan</th>
                  <th className="px-4 py-3">Stok Setelah</th>
                  <th className="px-4 py-3">Catatan</th>
                  <th className="px-4 py-3">Oleh & Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assetMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {MOVEMENT_LABELS[m.movementType] ?? m.movementType}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">{m.quantityAfter}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{m.note || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                      {m.performedByName} · {formatDateTimeId(m.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Custody Modal */}
      <Modal
        open={custodyOpen}
        onClose={() => setCustodyOpen(false)}
        title="Serah Terima Custody"
        subtitle={`Pilih pemegang untuk "${asset.name}". Status akan berubah menjadi In custody.`}
      >
        <form onSubmit={handleAssignCustody} className="space-y-4">
          {canManageCustody ? (
            <div>
              <label className="block text-xs font-medium text-slate-700">Pemegang Barang</label>
              <select
                value={custodyMemberId}
                onChange={(e) => setCustodyMemberId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} {m.memberType === 'non_registered' ? '(Tanpa Akun)' : ''}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-sm text-slate-700">
              Barang akan dicatat atas nama Anda (<span className="font-semibold">{currentMember.displayName}</span>).
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCustodyOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white hover:bg-[#D95814]"
            >
              {busy ? 'Memproses...' : 'Konfirmasi Serah Terima'}
            </button>
          </div>
        </form>
      </Modal>

      {/* QR Print Modal */}
      <Modal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title="Label QR Aset"
        subtitle="Tempelkan label ini pada barang fisik untuk pemindaian cepat."
      >
        <PrintableQrLabel
          code={asset.assetTag}
          title={asset.name}
          subtitle={location?.name ?? category?.name}
          workspaceName={workspace.name}
        />
      </Modal>

      {/* Edit Asset Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Ubah Detail Aset">
        <form onSubmit={handleEditAsset} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Nama Aset</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="available">Available</option>
                <option value="maintenance">Perawatan</option>
                <option value="retired">Dihentikan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Lokasi</label>
              <select
                value={editLocationId}
                onChange={(e) => setEditLocationId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Tanpa lokasi --</option>
                {locations.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Foto Aset</label>
            <AssetPhotoPicker value={editPhotoUrl} onChange={setEditPhotoUrl} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Deskripsi</label>
            <textarea
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white"
            >
              Simpan Perubahan
            </button>
          </div>
        </form>
      </Modal>

      {/* Update Photo Modal */}
      <Modal
        open={photoOpen}
        onClose={() => setPhotoOpen(false)}
        title={asset.photoUrl ? 'Ganti Foto Aset' : 'Tambah Foto Aset'}
        subtitle={`Perbarui foto untuk "${asset.name}".`}
      >
        <form onSubmit={handleUpdatePhoto} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}
          <AssetPhotoPicker value={photoDraft} onChange={setPhotoDraft} />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPhotoOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white hover:bg-[#D95814] disabled:opacity-60"
            >
              {busy ? 'Menyimpan...' : 'Simpan Foto'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={stockOpen}
        onClose={() => setStockOpen(false)}
        title="Catat Pergerakan Stok"
        subtitle={`Stok saat ini: ${asset.quantityAvailable} tersedia dari ${asset.quantityTotal} total unit.`}
      >
        <form onSubmit={handleStockMovement} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Jenis Pergerakan</label>
            <select
              value={movementType}
              onChange={(e) => setMovementType(e.target.value as StockMovementType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {Object.entries(MOVEMENT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {movementType === 'adjustment' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700">Selisih Penyesuaian (+/-)</label>
              <input
                type="number"
                value={stockDelta}
                onChange={(e) => setStockDelta(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          ) : movementType === 'transfer' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700">Lokasi Tujuan</label>
              <select
                value={newLocId}
                onChange={(e) => setNewLocId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Pilih lokasi --</option>
                {locations.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700">Jumlah Unit</label>
              <input
                type="number"
                min={1}
                value={stockQty}
                onChange={(e) => setStockQty(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">Catatan</label>
            <input
              type="text"
              value={stockNote}
              onChange={(e) => setStockNote(e.target.value)}
              placeholder="Alasan atau referensi pergerakan stok"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setStockOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white"
            >
              Simpan Pergerakan
            </button>
          </div>
        </form>
      </Modal>

      {/* Report Issue Modal */}
      <Modal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Laporkan Kendala Aset"
        subtitle={`Catat kerusakan atau masalah pada "${asset.name}".`}
      >
        <form onSubmit={handleCreateIssue} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Judul Kendala *</label>
            <input
              type="text"
              required
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="Contoh: Port HDMI longgar"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Tingkat Keparahan</label>
            <select
              value={issueSeverity}
              onChange={(e) => setIssueSeverity(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="low">Rendah</option>
              <option value="medium">Sedang</option>
              <option value="high">Tinggi</option>
              <option value="critical">Kritis</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Keterangan Tambahan</label>
            <textarea
              rows={3}
              value={issueDesc}
              onChange={(e) => setIssueDesc(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIssueOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white"
            >
              Kirim Laporan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
