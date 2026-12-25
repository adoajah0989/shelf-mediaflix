import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  LayoutGrid,
  List,
  Loader2,
  Package,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  canPerform,
  type Asset,
  type WorkspaceBootstrap,
} from '../shared/types';
import { AssetPhotoPicker } from './AssetPhotoPicker';
import { EmptyState, Modal, StatusBadge } from './ui';

export function AssetsView({
  data,
  onSelectAsset,
  onRefresh,
  openCreateSignal,
  onConsumeCreateSignal,
}: {
  data: WorkspaceBootstrap;
  onSelectAsset: (id: number) => void;
  onRefresh: () => Promise<void>;
  openCreateSignal: boolean;
  onConsumeCreateSignal: () => void;
}) {
  const { workspace, currentMember, assets, categories, locations, tags, assetModels, customFields, members } =
    data;

  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkLocationId, setBulkLocationId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setLocationFilter('all');
  };

  // Create Asset Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'name,category,location,trackingType,quantityTotal,serialNumber\nTripod Carbon Fiber,Kamera & Optik,Gudang Utama Rak A1,individual,1,SN-TRP-101\nKabel HDMI 2.1 5m,Kabel & Habis Pakai,Gudang Utama Rak A1,quantity,12,',
  );

  // Create form state
  const [name, setName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [trackingType, setTrackingType] = useState<'individual' | 'quantity'>('individual');
  const [quantityTotal, setQuantityTotal] = useState(1);
  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [assetModelId, setAssetModelId] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string | number | boolean>>({});

  // Inline tag editor (rendered as an expanded table row — no dialog/floating card)
  const [tagEditorAssetId, setTagEditorAssetId] = useState<number | null>(null);
  const [newTagName, setNewTagName] = useState('');
  const [tagBusyAssetId, setTagBusyAssetId] = useState<number | null>(null);
  const [tagError, setTagError] = useState('');

  React.useEffect(() => {
    if (openCreateSignal) {
      setCreateOpen(true);
      onConsumeCreateSignal();
    }
  }, [openCreateSignal, onConsumeCreateSignal]);

  const canCreate = canPerform(currentMember.role, 'create_asset', workspace.allowManagerAssetEdit);
  const canEdit = canPerform(currentMember.role, 'edit_asset', workspace.allowManagerAssetEdit);
  const canDelete = canPerform(currentMember.role, 'delete_asset', workspace.allowManagerAssetEdit);
  const canManageCatalog = canPerform(currentMember.role, 'manage_catalog', workspace.allowManagerAssetEdit);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && String(a.categoryId ?? '') !== categoryFilter) return false;
      if (locationFilter !== 'all' && String(a.locationId ?? '') !== locationFilter) return false;
      if (q) {
        const match =
          a.name.toLowerCase().includes(q) ||
          a.assetTag.toLowerCase().includes(q) ||
          (a.serialNumber ?? '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [assets, search, statusFilter, categoryFilter, locationFilter]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredAssets.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAssets.map((a) => a.id));
    }
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Tag QR', 'Nama', 'Tipe', 'Status', 'Tersedia', 'Total', 'Kategori', 'Lokasi', 'Serial'];
    const rows = filteredAssets.map((a) => {
      const cat = categories.find((c) => c.id === a.categoryId)?.name ?? '';
      const loc = locations.find((l) => l.id === a.locationId)?.name ?? '';
      return [
        a.id,
        a.assetTag,
        `"${a.name.replace(/"/g, '""')}"`,
        a.trackingType,
        a.status,
        a.quantityAvailable,
        a.quantityTotal,
        `"${cat.replace(/"/g, '""')}"`,
        `"${loc.replace(/"/g, '""')}"`,
        `"${(a.serialNumber ?? '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shelf-assets-${workspace.slug}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          serialNumber,
          trackingType,
          quantityTotal: trackingType === 'quantity' ? Number(quantityTotal) : 1,
          categoryId: categoryId ? Number(categoryId) : null,
          locationId: locationId ? Number(locationId) : null,
          assetModelId: assetModelId ? Number(assetModelId) : null,
          photoUrl,
          description,
          purchasePrice: purchasePrice ? Number(purchasePrice) : null,
          purchaseDate,
          tagIds: selectedTagIds,
          customFields: customValues,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Gagal menambah aset.');
        setBusy(false);
        return;
      }
      setCreateOpen(false);
      setName('');
      setSerialNumber('');
      setDescription('');
      setSelectedTagIds([]);
      setCustomValues({});
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        setErrorMsg('CSV minimal berisi header dan 1 baris data.');
        setBusy(false);
        return;
      }
      const headers = lines[0].split(',').map((h) => h.trim());
      const parsedRows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] ?? '';
        });
        return obj;
      });

      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/import`, {
        method: 'POST',
        body: JSON.stringify({ rows: parsedRows }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Gagal mengimpor CSV.');
        setBusy(false);
        return;
      }
      setImportOpen(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca CSV.');
    } finally {
      setBusy(false);
    }
  };

  const closeTagEditor = () => {
    setTagEditorAssetId(null);
    setNewTagName('');
    setTagError('');
  };

  const openTagEditor = (assetId: number) => {
    if (tagEditorAssetId === assetId) {
      closeTagEditor();
      return;
    }
    setTagEditorAssetId(assetId);
    setNewTagName('');
    setTagError('');
  };

  const persistAssetTags = async (asset: Asset, tagIds: number[]): Promise<boolean> => {
    setTagBusyAssetId(asset.id);
    setTagError('');
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/${asset.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ tagIds }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Gagal memperbarui tag aset.');
      await onRefresh();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memperbarui tag aset.';
      setTagError(message);
      setErrorMsg(message);
      return false;
    } finally {
      setTagBusyAssetId(null);
    }
  };

  const toggleAssetTag = async (asset: Asset, tagId: number) => {
    if (!canEdit || tagBusyAssetId === asset.id) return;
    const nextTagIds = asset.tagIds.includes(tagId)
      ? asset.tagIds.filter((id) => id !== tagId)
      : [...asset.tagIds, tagId];
    await persistAssetTags(asset, nextTagIds);
  };

  const createTagAndAssign = async (asset: Asset) => {
    const name = newTagName.trim();
    if (!name || !canManageCatalog || tagBusyAssetId === asset.id) return;

    setTagBusyAssetId(asset.id);
    setTagError('');
    setErrorMsg('');
    try {
      const existing = tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
      let tagId = existing?.id;

      if (existing && asset.tagIds.includes(existing.id)) {
        setTagError(`Tag "${existing.name}" sudah terpasang pada aset ini.`);
        return;
      }

      if (!tagId) {
        const res = await authFetch(`/api/workspaces/${workspace.id}/tags`, {
          method: 'POST',
          body: JSON.stringify({ name }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || 'Gagal membuat tag baru.');
        tagId = Number(json.id);
      }

      if (!tagId) throw new Error('Tag baru tidak valid.');

      const patchRes = await authFetch(`/api/workspaces/${workspace.id}/assets/${asset.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ tagIds: [...asset.tagIds, tagId] }),
      });
      const patchJson = await patchRes.json().catch(() => ({}));
      if (!patchRes.ok) throw new Error(patchJson?.error || 'Gagal memasang tag pada aset.');

      setNewTagName('');
      await onRefresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menambah tag.';
      setTagError(message);
      setErrorMsg(message);
    } finally {
      setTagBusyAssetId(null);
    }
  };

  const handleBulkAction = async (action: 'move_location' | 'delete') => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/assets/bulk`, {
        method: 'POST',
        body: JSON.stringify({
          assetIds: selectedIds,
          action,
          locationId: bulkLocationId ? Number(bulkLocationId) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Gagal menjalankan aksi massal.');
      } else {
        setSelectedIds([]);
        await onRefresh();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Primary Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">Assets</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Daftar barang satuan dan stok kuantitas beserta lokasi penyimpanan dan pemegang aktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden md:flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'table' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Tampilan Tabel"
            >
              <List className="h-3.5 w-3.5" />
              <span>Tabel</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Tampilan Grid"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Grid</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ekspor CSV</span>
          </button>
          {canCreate && (
            <>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Impor CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#D95814] active:scale-[0.99] transition-all"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Aset</span>
              </button>
            </>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-3 sm:p-3.5 shadow-2xs space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, kode QR (SHF-...), atau nomor seri..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#EF6820] focus:outline-none transition-colors"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 sm:flex-none rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-[#EF6820] focus:outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="available">Available</option>
            <option value="in_custody">In custody</option>
            <option value="maintenance">Perawatan</option>
            <option value="retired">Dihentikan</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="flex-1 sm:flex-none rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-[#EF6820] focus:outline-none"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="flex-1 sm:flex-none rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-[#EF6820] focus:outline-none"
          >
            <option value="all">Semua Lokasi</option>
            {locations.map((l) => (
              <option key={l.id} value={String(l.id)}>
                {l.name}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              title="Reset filter"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (canEdit || canDelete) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50/80 px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-900 tabular-nums">
              {selectedIds.length} aset dipilih
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-500 hover:text-slate-900 underline"
            >
              Batal pilih
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <>
                <select
                  value={bulkLocationId}
                  onChange={(e) => setBulkLocationId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="">Pindah ke lokasi...</option>
                  {locations.map((l) => (
                    <option key={l.id} value={String(l.id)}>
                      {l.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!bulkLocationId || busy}
                  onClick={() => handleBulkAction('move_location')}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
                >
                  Pindahkan
                </button>
              </>
            )}
            {canDelete && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleBulkAction('delete')}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Terpilih</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Assets Content */}
      {filteredAssets.length === 0 ? (
        <EmptyState
          title="Belum ada aset ditemukan"
          description="Tambahkan aset baru atau ubah kata kunci dan filter pencarian Anda."
          actionLabel={canCreate ? 'Tambah Aset Pertama' : undefined}
          onAction={canCreate ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <>
          {/* Mobile Card List (< md) OR PC Grid View */}
          <div
            className={`${
              viewMode === 'grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5'
                : 'md:hidden space-y-2.5'
            }`}
          >
            {filteredAssets.map((asset: Asset) => {
              const cat = categories.find((c) => c.id === asset.categoryId);
              const loc = locations.find((l) => l.id === asset.locationId);
              const holder = members.find((m) => m.id === asset.custodyMemberId);
              const isSelected = selectedIds.includes(asset.id);

              if (viewMode === 'grid') {
                return (
                  <div
                    key={asset.id}
                    className={`group relative flex flex-col overflow-hidden rounded-xl border bg-white shadow-2xs transition-all hover:shadow-sm ${
                      isSelected ? 'border-[#EF6820] ring-1 ring-[#EF6820]/30' : 'border-slate-200/80 hover:border-slate-300'
                    }`}
                  >
                    <div className="absolute left-3 top-3 z-10">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(asset.id)}
                        aria-label={`Pilih ${asset.name}`}
                        className="h-4 w-4 rounded border-slate-300 bg-white/90 text-[#EF6820] shadow-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectAsset(asset.id)}
                      className="flex flex-1 flex-col text-left"
                    >
                      {asset.photoUrl ? (
                        <img
                          src={asset.photoUrl}
                          alt={asset.name}
                          referrerPolicy="no-referrer"
                          className="aspect-[16/10] w-full object-cover bg-slate-100 border-b border-slate-100"
                        />
                      ) : (
                        <div className="flex aspect-[16/10] w-full items-center justify-center bg-slate-50 text-slate-300 border-b border-slate-100">
                          <Package className="h-8 w-8" />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col justify-between p-4 gap-3">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono text-[11px] font-medium text-slate-500">
                              {asset.assetTag}
                            </span>
                            <StatusBadge status={asset.status} />
                          </div>
                          <h3 className="mt-1.5 font-semibold text-sm text-slate-900 group-hover:text-[#EF6820] transition-colors line-clamp-1">
                            {asset.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500 truncate">
                            {cat?.name ?? 'Tanpa kategori'} · {loc?.name ?? 'Tanpa lokasi'}
                          </p>
                        </div>
                        <div className="pt-2.5 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
                          {asset.trackingType === 'quantity' ? (
                            <span>
                              Stok: <strong className="text-slate-900">{asset.quantityAvailable}</strong> /{' '}
                              {asset.quantityTotal}
                            </span>
                          ) : holder ? (
                            <span>
                              Pemegang: <strong className="text-slate-900">{holder.displayName}</strong>
                            </span>
                          ) : (
                            <span className="text-slate-400">Di penyimpanan</span>
                          )}
                        </div>
                      </div>
                    </button>
                  </div>
                );
              }

              // Mobile Card (< md)
              return (
                <div
                  key={asset.id}
                  className={`flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-2xs transition-colors ${
                    isSelected ? 'border-[#EF6820] bg-orange-50/20' : 'border-slate-200/80'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(asset.id)}
                    aria-label={`Pilih ${asset.name}`}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#EF6820] shrink-0"
                  />
                  <button
                    type="button"
                    onClick={() => onSelectAsset(asset.id)}
                    className="flex flex-1 min-w-0 items-start gap-3 text-left"
                  >
                    {asset.photoUrl ? (
                      <img
                        src={asset.photoUrl}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm text-slate-900 truncate">{asset.name}</div>
                        <StatusBadge status={asset.status} />
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-mono text-slate-600">{asset.assetTag}</span>
                        <span>·</span>
                        <span className="truncate">{loc?.name ?? 'Tanpa lokasi'}</span>
                      </div>
                      <div className="mt-1.5 text-xs text-slate-600 tabular-nums">
                        {asset.trackingType === 'quantity' ? (
                          <span>
                            {asset.quantityAvailable} / {asset.quantityTotal} unit tersedia
                          </span>
                        ) : holder ? (
                          <span>
                            Pemegang: <strong className="text-slate-900">{holder.displayName}</strong>
                          </span>
                        ) : (
                          <span className="text-slate-400">Di penyimpanan</span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (md+ when viewMode === 'table') */}
          {viewMode === 'table' && (
            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.length === filteredAssets.length && filteredAssets.length > 0}
                        onChange={toggleSelectAll}
                        aria-label="Pilih semua aset"
                        className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
                      />
                    </th>
                    <th className="px-4 py-3">Aset</th>
                    <th className="px-4 py-3">Kode QR</th>
                    <th className="px-4 py-3">Kategori & Lokasi</th>
                    <th className="px-4 py-3">Tag</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Pemegang / Stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAssets.map((asset: Asset) => {
                    const cat = categories.find((c) => c.id === asset.categoryId);
                    const loc = locations.find((l) => l.id === asset.locationId);
                    const holder = members.find((m) => m.id === asset.custodyMemberId);
                    const assetTags = tags.filter((t) => asset.tagIds.includes(t.id));
                    const tagEditorOpen = tagEditorAssetId === asset.id;
                    const tagBusy = tagBusyAssetId === asset.id;
                    return (
                      <React.Fragment key={asset.id}>
                        <tr
                          className={`transition-colors ${
                            tagEditorOpen ? 'bg-brand-50/40 hover:bg-brand-50/50' : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(asset.id)}
                              onChange={() => toggleSelect(asset.id)}
                              aria-label={`Pilih ${asset.name}`}
                              className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => onSelectAsset(asset.id)}
                              className="flex items-center gap-3 text-left group"
                            >
                              {asset.photoUrl ? (
                                <img
                                  src={asset.photoUrl}
                                  alt={asset.name}
                                  referrerPolicy="no-referrer"
                                  className="h-10 w-12 shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100"
                                />
                              ) : (
                                <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                                  <Package className="h-4 w-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 group-hover:text-[#EF6820] transition-colors">
                                  {asset.name}
                                </div>
                                {asset.serialNumber && (
                                  <div className="text-xs font-mono text-slate-400">SN: {asset.serialNumber}</div>
                                )}
                              </div>
                            </button>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                            {asset.assetTag}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <span>{cat?.name ?? 'Tanpa kategori'}</span>
                            <span className="mx-1.5 text-slate-300">·</span>
                            <span>{loc?.name ?? 'Tanpa lokasi'}</span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex max-w-[230px] flex-wrap items-center gap-1">
                              {assetTags.slice(0, 2).map((t) => (
                                <span
                                  key={t.id}
                                  className="inline-flex max-w-[110px] items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                                >
                                  <span className="truncate">{t.name}</span>
                                  {canEdit && !tagBusy && (
                                    <button
                                      type="button"
                                      onClick={() => toggleAssetTag(asset, t.id)}
                                      aria-label={`Lepas tag ${t.name} dari ${asset.name}`}
                                      className="text-slate-400 transition-colors hover:text-red-600"
                                    >
                                      <X className="h-2.5 w-2.5" />
                                    </button>
                                  )}
                                </span>
                              ))}
                              {assetTags.length > 2 && (
                                <span
                                  className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 tabular-nums"
                                  title={assetTags
                                    .slice(2)
                                    .map((t) => t.name)
                                    .join(', ')}
                                >
                                  +{assetTags.length - 2}
                                </span>
                              )}
                              {assetTags.length === 0 && (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openTagEditor(asset.id)}
                                  aria-expanded={tagEditorOpen}
                                  aria-label={`Kelola tag untuk ${asset.name}`}
                                  className={`inline-flex items-center gap-1 rounded-md border border-dashed px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                                    tagEditorOpen
                                      ? 'border-brand-400 bg-brand-50 text-brand-700'
                                      : 'border-slate-300 text-slate-500 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700'
                                  }`}
                                >
                                  {tagBusy ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Plus className="h-3 w-3" />
                                  )}
                                  <span>Tag</span>
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={asset.status} />
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                            {asset.trackingType === 'quantity' ? (
                              <span>
                                {asset.quantityAvailable} / {asset.quantityTotal} unit tersedia
                              </span>
                            ) : holder ? (
                              <span className="font-medium text-slate-900">{holder.displayName}</span>
                            ) : (
                              <span className="text-slate-400">Di penyimpanan</span>
                            )}
                          </td>
                        </tr>

                        {tagEditorOpen && (
                          <tr className="bg-brand-50/30">
                            <td colSpan={7} className="px-4 pb-4 pt-1">
                              <div className="rounded-xl border border-brand-100 bg-white p-3.5 shadow-card">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="text-xs font-semibold text-slate-700">
                                    Tag untuk{' '}
                                    <span className="text-brand-700">{asset.name}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={closeTagEditor}
                                    aria-label="Tutup editor tag"
                                    className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                  {tags.length === 0 && (
                                    <span className="text-xs text-slate-500">
                                      Belum ada tag di workspace ini.
                                    </span>
                                  )}
                                  {tags.map((t) => {
                                    const active = asset.tagIds.includes(t.id);
                                    return (
                                      <button
                                        key={t.id}
                                        type="button"
                                        disabled={tagBusy}
                                        aria-pressed={active}
                                        onClick={() => toggleAssetTag(asset, t.id)}
                                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
                                          active
                                            ? 'border-brand-300 bg-brand-50 text-brand-700'
                                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                        }`}
                                      >
                                        {active && <Check className="h-3 w-3" />}
                                        <span>{t.name}</span>
                                      </button>
                                    );
                                  })}
                                </div>

                                {canManageCatalog ? (
                                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                                    <input
                                      type="text"
                                      value={newTagName}
                                      onChange={(e) => setNewTagName(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          void createTagAndAssign(asset);
                                        }
                                      }}
                                      placeholder="Ketik nama tag baru lalu Enter..."
                                      className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs transition-shadow focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
                                    />
                                    <button
                                      type="button"
                                      disabled={!newTagName.trim() || tagBusy}
                                      onClick={() => void createTagAndAssign(asset)}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-40"
                                    >
                                      {tagBusy ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <Plus className="h-3 w-3" />
                                      )}
                                      <span>Buat & pasang</span>
                                    </button>
                                  </div>
                                ) : (
                                  <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
                                    Membuat tag baru membutuhkan izin Administrator. Anda tetap bisa
                                    memasang atau melepas tag yang sudah ada.
                                  </p>
                                )}

                                {tagError && <p className="mt-2 text-xs text-red-600">{tagError}</p>}
                                <p className="mt-2 text-[11px] text-slate-400">
                                  Klik tag untuk memasang / melepas langsung di tabel — tanpa membuka dialog.
                                </p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Create Asset Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Aset Baru"
        subtitle="Aset otomatis mendapatkan kode QR unik dan berstatus Available."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateAsset} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Nama Aset *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Kamera Sony FX6 #02"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Tipe Pelacakan</label>
              <select
                value={trackingType}
                onChange={(e) => setTrackingType(e.target.value as 'individual' | 'quantity')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="individual">Barang Satuan (Individual)</option>
                <option value="quantity">Stok Berjumlah (Quantity Tracked)</option>
              </select>
            </div>

            {trackingType === 'individual' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700">Nomor Seri</label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="Opsional"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700">Jumlah Stok Awal</label>
                <input
                  type="number"
                  min={1}
                  value={quantityTotal}
                  onChange={(e) => setQuantityTotal(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Kategori</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Pilih kategori --</option>
                {categories.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Lokasi Penyimpanan</label>
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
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

            <div>
              <label className="block text-xs font-medium text-slate-700">Model Aset</label>
              <select
                value={assetModelId}
                onChange={(e) => setAssetModelId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Tanpa model --</option>
                {assetModels.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.name} ({m.manufacturer})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Harga Beli ({workspace.defaultCurrency})</label>
              <input
                type="number"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="Opsional"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Tanggal Pembelian</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Foto Aset (Pilih / URL)</label>
              <div className="mt-1.5">
                <AssetPhotoPicker value={photoUrl} onChange={setPhotoUrl} />
              </div>
            </div>

            {tags.length > 0 && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Tags</label>
                <div className="flex flex-wrap gap-2">
                  {tags.map((t) => {
                    const active = selectedTagIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setSelectedTagIds((prev) =>
                            active ? prev.filter((x) => x !== t.id) : [...prev, t.id],
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#EF6820] bg-orange-50 text-[#C24E12]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {customFields.length > 0 && (
              <div className="sm:col-span-2 border-t border-slate-200 pt-3 space-y-3">
                <div className="text-xs font-semibold text-slate-700">Kolom Tambahan (Custom Fields)</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {customFields.map((cf) => (
                    <div key={cf.id}>
                      <label className="block text-xs font-medium text-slate-600">{cf.name}</label>
                      {cf.fieldType === 'select' ? (
                        <select
                          value={String(customValues[cf.name] ?? '')}
                          onChange={(e) =>
                            setCustomValues((prev) => ({ ...prev, [cf.name]: e.target.value }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        >
                          <option value="">-- Pilih --</option>
                          {cf.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : cf.fieldType === 'boolean' ? (
                        <label className="mt-1.5 flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(customValues[cf.name])}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [cf.name]: e.target.checked }))
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
                          />
                          <span>Ya</span>
                        </label>
                      ) : (
                        <input
                          type={
                            cf.fieldType === 'date'
                              ? 'date'
                              : cf.fieldType === 'number' || cf.fieldType === 'currency'
                                ? 'number'
                                : 'text'
                          }
                          value={String(customValues[cf.name] ?? '')}
                          onChange={(e) =>
                            setCustomValues((prev) => ({ ...prev, [cf.name]: e.target.value }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Deskripsi</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white hover:bg-[#D95814] disabled:opacity-60"
            >
              {busy ? 'Menyimpan...' : 'Simpan Aset'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Impor Aset dari CSV"
        subtitle="Tempelkan isi CSV atau unggah berkas .csv dengan kolom name, category, location, trackingType, quantityTotal, serialNumber."
      >
        <form onSubmit={handleImportCsv} className="space-y-4">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((txt) => setCsvText(txt));
            }}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium"
          />
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs text-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white hover:bg-[#D95814]"
            >
              {busy ? 'Mengimpor...' : 'Jalankan Impor'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
