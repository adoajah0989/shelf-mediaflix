import React, { useState } from 'react';
import {
  ArrowLeft,
  Layers,
  Plus,
  QrCode,
  Trash2,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { canPerform, type WorkspaceBootstrap } from '../shared/types';
import { PrintableQrLabel, QrCodeGraphic } from './QrCodeView';
import { EmptyState, Modal, StatusBadge } from './ui';

export function KitsView({
  data,
  selectedKitId,
  onSelectKit,
  onSelectAsset,
  onRefresh,
}: {
  data: WorkspaceBootstrap;
  selectedKitId: number | null;
  onSelectKit: (id: number | null) => void;
  onSelectAsset: (assetId: number) => void;
  onRefresh: () => Promise<void>;
}) {
  const { workspace, currentMember, kits, assets, locations, members } = data;
  const [createOpen, setCreateOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [custodyOpen, setCustodyOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [locationId, setLocationId] = useState('');
  const [selectedItems, setSelectedItems] = useState<Array<{ assetId: number; quantity: number }>>([]);
  const [custodyMemberId, setCustodyMemberId] = useState<number>(currentMember.id);

  const canCreate = canPerform(currentMember.role, 'create_asset', workspace.allowManagerAssetEdit);
  const canDelete = canPerform(currentMember.role, 'delete_asset', workspace.allowManagerAssetEdit);
  const canManageCustody = canPerform(currentMember.role, 'manage_all_custody', workspace.allowManagerAssetEdit);
  const canSelfCustody = canPerform(currentMember.role, 'self_custody', workspace.allowManagerAssetEdit);

  const activeKit = selectedKitId ? kits.find((k) => k.id === selectedKitId) : null;

  const toggleAssetInKit = (assetId: number) => {
    setSelectedItems((prev) =>
      prev.some((i) => i.assetId === assetId)
        ? prev.filter((i) => i.assetId !== assetId)
        : [...prev, { assetId, quantity: 1 }],
    );
  };

  const handleCreateKit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/kits`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          locationId: locationId ? Number(locationId) : null,
          items: selectedItems,
        }),
      });
      if (res.ok) {
        setCreateOpen(false);
        setName('');
        setDescription('');
        setSelectedItems([]);
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleKitCustody = async (action: 'assign' | 'release') => {
    if (!activeKit) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/kits/${activeKit.id}/custody`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          memberId: canManageCustody ? custodyMemberId : currentMember.id,
        }),
      });
      if (res.ok) {
        setCustodyOpen(false);
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteKit = async (kitId: number) => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/kits/${kitId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        onSelectKit(null);
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  if (activeKit) {
    const loc = locations.find((l) => l.id === activeKit.locationId);
    const holder = members.find((m) => m.id === activeKit.custodyMemberId);

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectKit(null)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-semibold text-slate-900">{activeKit.name}</h1>
                <StatusBadge status={activeKit.status} />
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                <span className="font-mono font-medium text-slate-700">{activeKit.kitTag}</span>
                <span className="mx-1.5">·</span>
                <span>{loc?.name ?? 'Tanpa lokasi'}</span>
                {holder && (
                  <>
                    <span className="mx-1.5">·</span>
                    <span>Pemegang: {holder.displayName}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeKit.status === 'available' && (canManageCustody || canSelfCustody) && (
              <button
                type="button"
                onClick={() => setCustodyOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
              >
                <UserCheck className="h-4 w-4" />
                <span>Serahkan Kit</span>
              </button>
            )}
            {activeKit.status === 'in_custody' && (canManageCustody || canSelfCustody) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleKitCustody('release')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white"
              >
                <UserMinus className="h-4 w-4" />
                <span>Lepaskan Custody</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <QrCode className="h-4 w-4 text-[#EF6820]" />
              <span>Label QR</span>
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => handleDeleteKit(activeKit.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Isi Paket Kit ({activeKit.items.length} item)
              </h2>
              {activeKit.description && (
                <p className="mt-1 text-xs text-slate-500">{activeKit.description}</p>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {activeKit.items.map((ki) => {
                const asset = assets.find((a) => a.id === ki.assetId);
                if (!asset) return null;
                return (
                  <button
                    key={ki.id}
                    type="button"
                    onClick={() => onSelectAsset(asset.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 text-left hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{asset.name}</div>
                      <div className="text-xs font-mono text-slate-500">{asset.assetTag}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-slate-500 tabular-nums">{ki.quantity} unit</span>
                      <StatusBadge status={asset.status} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col items-center text-center">
              <QrCodeGraphic value={`shelf://tag/${activeKit.kitTag}`} size={140} />
              <div className="mt-3 font-mono text-sm font-semibold text-slate-900">{activeKit.kitTag}</div>
              <p className="mt-1 text-xs text-slate-500">Kode QR paket kit untuk serah terima cepat.</p>
            </div>
          </div>
        </div>

        <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="Label QR Kit">
          <PrintableQrLabel
            code={activeKit.kitTag}
            title={activeKit.name}
            subtitle={`${activeKit.items.length} item dalam paket`}
            workspaceName={workspace.name}
          />
        </Modal>

        <Modal open={custodyOpen} onClose={() => setCustodyOpen(false)} title="Serahkan Custody Kit">
          <div className="space-y-4">
            {canManageCustody && (
              <div>
                <label className="block text-xs font-medium text-slate-700">Pemegang Kit</label>
                <select
                  value={custodyMemberId}
                  onChange={(e) => setCustodyMemberId(Number(e.target.value))}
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
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCustodyOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleKitCustody('assign')}
                className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white"
              >
                Konfirmasi Serah Terima
              </button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">Kits</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Kumpulan aset yang dikelompokkan dan dipinjamkan sebagai satu paket.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#D95814] active:scale-[0.99] transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Kit Baru</span>
          </button>
        )}
      </div>

      {kits.length === 0 ? (
        <EmptyState
          title="Belum ada paket kit"
          description="Gabungkan beberapa kamera, mikrofon, dan kabel menjadi satu paket kit agar mudah dipinjam."
          actionLabel={canCreate ? 'Buat Kit Pertama' : undefined}
          onAction={canCreate ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <>
          {/* Mobile Kit Cards */}
          <div className="md:hidden space-y-2.5">
            {kits.map((kit) => {
              const loc = locations.find((l) => l.id === kit.locationId);
              const holder = members.find((m) => m.id === kit.custodyMemberId);
              return (
                <button
                  key={kit.id}
                  type="button"
                  onClick={() => onSelectKit(kit.id)}
                  className="w-full rounded-xl border border-slate-200/80 bg-white p-4 text-left shadow-2xs active:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                      <Layers className="h-4 w-4 text-[#EF6820] shrink-0" />
                      <span>{kit.name}</span>
                    </div>
                    <StatusBadge status={kit.status} />
                  </div>
                  {kit.description && (
                    <p className="mt-1 line-clamp-1 text-xs text-slate-500">{kit.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                    <span className="font-mono text-slate-700">{kit.kitTag}</span>
                    <span>·</span>
                    <span>{kit.items.length} aset</span>
                    <span>·</span>
                    <span>{holder ? `Pemegang: ${holder.displayName}` : loc?.name ?? 'Tersedia'}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Desktop Kit Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Nama Paket Kit</th>
                  <th className="px-4 py-3">Kode QR</th>
                  <th className="px-4 py-3">Isi Paket</th>
                  <th className="px-4 py-3">Lokasi / Pemegang</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kits.map((kit) => {
                  const loc = locations.find((l) => l.id === kit.locationId);
                  const holder = members.find((m) => m.id === kit.custodyMemberId);
                  return (
                    <tr
                      key={kit.id}
                      onClick={() => onSelectKit(kit.id)}
                      className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2 font-medium text-slate-900">
                          <Layers className="h-3.5 w-3.5 text-[#EF6820] shrink-0" />
                          <span>{kit.name}</span>
                        </div>
                        {kit.description && (
                          <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">{kit.description}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {kit.kitTag}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {kit.items.length} aset
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {holder ? `Pemegang: ${holder.displayName}` : loc?.name ?? 'Tersedia'}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={kit.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Paket Kit Baru"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateKit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Nama Kit *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Paket Podcast Portable"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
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
            <label className="block text-xs font-medium text-slate-700">Deskripsi</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Pilih Aset Anggota Kit
            </label>
            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
              {assets.map((a) => {
                const chosen = selectedItems.find((i) => i.assetId === a.id);
                return (
                  <div key={a.id} className="flex items-center justify-between px-3 py-2 text-sm">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(chosen)}
                        onChange={() => toggleAssetInKit(a.id)}
                        className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
                      />
                      <span className="text-slate-900">{a.name}</span>
                    </label>
                    {chosen && a.trackingType === 'quantity' && (
                      <input
                        type="number"
                        min={1}
                        max={a.quantityTotal}
                        value={chosen.quantity}
                        onChange={(e) =>
                          setSelectedItems((prev) =>
                            prev.map((p) =>
                              p.assetId === a.id
                                ? { ...p, quantity: Math.max(1, Number(e.target.value)) }
                                : p,
                            ),
                          )
                        }
                        className="w-16 rounded border border-slate-300 px-2 py-1 text-xs tabular-nums"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white"
            >
              Simpan Kit
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
