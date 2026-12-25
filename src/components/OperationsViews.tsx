import React, { useState } from 'react';
import {
  Check,
  Download,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  canPerform,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type CustomFieldType,
  type WorkspaceBootstrap,
  type WorkspaceRole,
} from '../shared/types';
import { EmptyState, formatCurrency, formatDateId, Modal, StatusBadge } from './ui';

export function RemindersView({
  data,
  onRefresh,
}: {
  data: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
}) {
  const { workspace, currentMember, reminders, assets, members } = data;
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [assetId, setAssetId] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const canManage = canPerform(currentMember.role, 'manage_reminders_issues', workspace.allowManagerAssetEdit);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/reminders`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          dueDate,
          assetId: assetId ? Number(assetId) : null,
          notes,
        }),
      });
      if (res.ok) {
        setOpen(false);
        setTitle('');
        setNotes('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (id: number, status: 'completed' | 'dismissed') => {
    await authFetch(`/api/workspaces/${workspace.id}/reminders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">Reminders</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Pengingat perawatan berkala, kalibrasi, atau perpanjangan lisensi aset.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#D95814]"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Pengingat</span>
          </button>
        )}
      </div>

      {reminders.length === 0 ? (
        <EmptyState
          title="Belum ada pengingat"
          description="Jadwalkan pengingat kalibrasi atau servis aset agar peralatan tetap prima."
          actionLabel={canManage ? 'Tambah Pengingat' : undefined}
          onAction={canManage ? () => setOpen(true) : undefined}
        />
      ) : (
        <>
          {/* Mobile Reminder Cards */}
          <div className="md:hidden space-y-2.5">
            {reminders.map((r) => {
              const asset = assets.find((a) => a.id === r.assetId);
              const member = members.find((m) => m.id === r.assignedMemberId);
              return (
                <div key={r.id} className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900">{r.title}</div>
                      {r.notes && <div className="mt-0.5 text-xs text-slate-500">{r.notes}</div>}
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                    <span>{asset?.name ?? 'Umum'}</span>
                    <span>·</span>
                    <span>Jatuh tempo: {formatDateId(r.dueDate)}</span>
                    <span>·</span>
                    <span>{member?.displayName ?? '-'}</span>
                  </div>
                  {canManage && r.status === 'open' && (
                    <div className="pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleStatus(r.id, 'completed')}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/50 py-1.5 text-xs font-medium text-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Tandai Selesai</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Reminder Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Pengingat</th>
                  <th className="px-4 py-3">Aset Terkait</th>
                  <th className="px-4 py-3">Jatuh Tempo</th>
                  <th className="px-4 py-3">Penanggung Jawab</th>
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reminders.map((r) => {
                  const asset = assets.find((a) => a.id === r.assetId);
                  const member = members.find((m) => m.id === r.assignedMemberId);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{r.title}</div>
                        {r.notes && <div className="text-xs text-slate-500">{r.notes}</div>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{asset?.name ?? 'Umum'}</td>
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-700">{formatDateId(r.dueDate)}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{member?.displayName ?? '-'}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      {canManage && (
                        <td className="px-5 py-3 text-right space-x-2">
                          {r.status === 'open' && (
                            <button
                              type="button"
                              onClick={() => handleStatus(r.id, 'completed')}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Selesai</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Buat Pengingat Baru">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Judul Pengingat *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Tanggal Jatuh Tempo</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Aset (Opsional)</label>
              <select
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Umum</option>
                {assets.map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.name}
                  </option>
                ))}
              </select>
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
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" disabled={busy} className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white">
              Simpan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function IssuesView({
  data,
  onRefresh,
  onSelectAsset,
}: {
  data: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
  onSelectAsset: (assetId: number) => void;
}) {
  const { workspace, currentMember, issues, assets, members } = data;
  const [open, setOpen] = useState(false);
  const [assetId, setAssetId] = useState(String(assets[0]?.id ?? ''));
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  const canManage = canPerform(currentMember.role, 'manage_reminders_issues', workspace.allowManagerAssetEdit);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/issues`, {
        method: 'POST',
        body: JSON.stringify({ assetId: Number(assetId), title, severity, description }),
      });
      if (res.ok) {
        setOpen(false);
        setTitle('');
        setDescription('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (id: number, status: 'in_progress' | 'resolved') => {
    await authFetch(`/api/workspaces/${workspace.id}/issues/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">Issues</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Laporan kerusakan atau kendala teknis peralatan dari anggota tim.
          </p>
        </div>
        {assets.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setAssetId(String(assets[0]?.id ?? ''));
              setOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#D95814]"
          >
            <Plus className="h-4 w-4" />
            <span>Laporkan Masalah</span>
          </button>
        )}
      </div>

      {issues.length === 0 ? (
        <EmptyState
          title="Tidak ada laporan masalah"
          description="Seluruh peralatan berada dalam kondisi operasional yang baik."
        />
      ) : (
        <>
          {/* Mobile Issue Cards */}
          <div className="md:hidden space-y-2.5">
            {issues.map((i) => {
              const asset = assets.find((a) => a.id === i.assetId);
              const reporter = members.find((m) => m.id === i.reportedByMemberId);
              return (
                <div key={i.id} className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900">{i.title}</div>
                      {i.description && <div className="mt-0.5 text-xs text-slate-500">{i.description}</div>}
                    </div>
                    <StatusBadge status={i.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    {asset ? (
                      <button
                        type="button"
                        onClick={() => onSelectAsset(asset.id)}
                        className="font-medium text-[#EF6820] hover:underline"
                      >
                        {asset.name}
                      </button>
                    ) : (
                      <span>-</span>
                    )}
                    <span>·</span>
                    <span className="capitalize">Prioritas: {i.severity}</span>
                    <span>·</span>
                    <span>{reporter?.displayName ?? '-'}</span>
                  </div>
                  {canManage && i.status !== 'resolved' && (
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      {i.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => handleStatus(i.id, 'in_progress')}
                          className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-medium text-slate-700"
                        >
                          Proses
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStatus(i.id, 'resolved')}
                        className="flex-1 rounded-lg border border-emerald-200 bg-emerald-50/50 py-1.5 text-xs font-medium text-emerald-700"
                      >
                        Selesaikan
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Issue Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Kendala</th>
                  <th className="px-4 py-3">Aset</th>
                  <th className="px-4 py-3">Pelapor</th>
                  <th className="px-4 py-3">Prioritas</th>
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-5 py-3 text-right">Tindak Lanjut</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.map((i) => {
                  const asset = assets.find((a) => a.id === i.assetId);
                  const reporter = members.find((m) => m.id === i.reportedByMemberId);
                  return (
                    <tr key={i.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{i.title}</div>
                        {i.description && <div className="text-xs text-slate-500">{i.description}</div>}
                      </td>
                      <td className="px-4 py-3">
                        {asset ? (
                          <button
                            type="button"
                            onClick={() => onSelectAsset(asset.id)}
                            className="text-xs font-medium text-[#EF6820] hover:underline"
                          >
                            {asset.name}
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{reporter?.displayName ?? '-'}</td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700 capitalize">{i.severity}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={i.status} />
                      </td>
                      {canManage && (
                        <td className="px-5 py-3 text-right space-x-2 whitespace-nowrap">
                          {i.status === 'open' && (
                            <button
                              type="button"
                              onClick={() => handleStatus(i.id, 'in_progress')}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Proses
                            </button>
                          )}
                          {i.status !== 'resolved' && (
                            <button
                              type="button"
                              onClick={() => handleStatus(i.id, 'resolved')}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50"
                            >
                              Selesaikan
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Laporkan Kendala Peralatan">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Aset *</label>
            <select
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {assets.map((a) => (
                <option key={a.id} value={String(a.id)}>
                  {a.name} ({a.assetTag})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Judul Masalah *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Prioritas</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="low">Rendah</option>
              <option value="medium">Sedang</option>
              <option value="high">Tinggi</option>
              <option value="critical">Kritis</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Deskripsi</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" disabled={busy} className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white">
              Kirim Laporan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ReportsView({ data }: { data: WorkspaceBootstrap }) {
  const { workspace, assets, bookings, categories, locations, audits, issues } = data;

  const totalValue = assets.reduce(
    (sum, a) => sum + (a.purchasePrice ?? 0) * (a.trackingType === 'quantity' ? a.quantityTotal : 1),
    0,
  );

  const exportFullReport = () => {
    const lines = [
      `Laporan Workspace,${workspace.name}`,
      `Total Aset,${assets.length}`,
      `Nilai Inventaris,${totalValue}`,
      `Total Booking,${bookings.length}`,
      `Audit Selesai,${audits.filter((a) => a.status === 'completed').length}`,
      `Kendala Terbuka,${issues.filter((i) => i.status !== 'resolved').length}`,
      '',
      'Kategori,Jumlah Aset,Total Unit',
      ...categories.map((c) => {
        const list = assets.filter((a) => a.categoryId === c.id);
        const units = list.reduce((s, a) => s + a.quantityTotal, 0);
        return `"${c.name}",${list.length},${units}`;
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shelf-laporan-${workspace.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">Reports</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Ringkasan nilai aset, sebaran per kategori/lokasi, dan statistik peminjaman.
          </p>
        </div>
        <button
          type="button"
          onClick={exportFullReport}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Unduh Laporan CSV</span>
        </button>
      </div>

      <div className="grid gap-3 sm:gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs text-slate-500">Estimasi Nilai Inventaris</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatCurrency(totalValue, workspace.defaultCurrency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs text-slate-500">Tingkat Ketersediaan Aset Satuan</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {assets.filter((a) => a.trackingType === 'individual').length > 0
              ? `${Math.round(
                  (assets.filter((a) => a.trackingType === 'individual' && a.status === 'available').length /
                    assets.filter((a) => a.trackingType === 'individual').length) *
                    100,
                )}%`
              : '0%'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="text-xs text-slate-500">Total Booking Tercatat</div>
          <div className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {bookings.length}
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Sebaran per Kategori</h2>
          <div className="space-y-3.5">
            {categories.map((c) => {
              const count = assets.filter((a) => a.categoryId === c.id).length;
              const pct = assets.length > 0 ? Math.round((count / assets.length) * 100) : 0;
              return (
                <div key={c.id} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800">{c.name}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {count} aset ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-[#EF6820]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Sebaran per Lokasi</h2>
          <div className="space-y-3.5">
            {locations.map((l) => {
              const count = assets.filter((a) => a.locationId === l.id).length;
              const pct = assets.length > 0 ? Math.round((count / assets.length) * 100) : 0;
              return (
                <div key={l.id} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800">{l.name}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {count} aset ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-slate-800" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MasterDataView({
  mode,
  data,
  onRefresh,
}: {
  mode: 'categories' | 'tags' | 'locations';
  data: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
}) {
  const { workspace, currentMember, categories, tags, locations, assets } = data;
  const [name, setName] = useState('');
  const [extra, setExtra] = useState('');
  const [busy, setBusy] = useState(false);

  const canManage = canPerform(currentMember.role, 'manage_catalog', workspace.allowManagerAssetEdit);

  const title =
    mode === 'categories' ? 'Categories' : mode === 'tags' ? 'Tags' : 'Locations';

  const items = mode === 'categories' ? categories : mode === 'tags' ? tags : locations;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const payload =
        mode === 'locations'
          ? { name, address: extra }
          : mode === 'categories'
            ? { name, description: extra }
            : { name };
      const res = await authFetch(`/api/workspaces/${workspace.id}/${mode}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setName('');
        setExtra('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    await authFetch(`/api/workspaces/${workspace.id}/${mode}/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Data induk untuk pengelompokan, pencarian, dan penempatan peralatan di workspace.
        </p>
      </div>

      {canManage && (
        <form onSubmit={handleAdd} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`Nama ${title.toLowerCase()} baru...`}
            className="flex-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
          />
          {mode !== 'tags' && (
            <input
              type="text"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              placeholder={mode === 'locations' ? 'Alamat / ruangan (opsional)' : 'Deskripsi (opsional)'}
              className="flex-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#EF6820] px-4 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah</span>
          </button>
        </form>
      )}

      <div className="overflow-x-auto border-y border-slate-200">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-3 pr-4">Nama</th>
              {mode !== 'tags' && <th className="px-4 py-3">Keterangan</th>}
              <th className="px-4 py-3">Jumlah Aset</th>
              {canManage && <th className="py-3 pl-4 text-right">Hapus</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => {
              const count =
                mode === 'categories'
                  ? assets.filter((a) => a.categoryId === item.id).length
                  : mode === 'locations'
                    ? assets.filter((a) => a.locationId === item.id).length
                    : assets.filter((a) => a.tagIds.includes(item.id)).length;
              return (
                <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 pr-4 font-medium text-slate-900">{item.name}</td>
                  {mode !== 'tags' && (
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {'address' in item
                        ? (item as { address: string | null }).address || '-'
                        : 'description' in item
                          ? (item as { description: string | null }).description || '-'
                          : '-'}
                    </td>
                  )}
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">{count}</td>
                  {canManage && (
                    <td className="py-3 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TeamView({
  data,
  onRefresh,
}: {
  data: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
}) {
  const { workspace, currentMember, members } = data;
  const [open, setOpen] = useState(false);
  const [memberType, setMemberType] = useState<'invited' | 'non_registered'>('invited');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<WorkspaceRole>('self_service');
  const [department, setDepartment] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const canManageTeam = canPerform(currentMember.role, 'manage_team', workspace.allowManagerAssetEdit);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/members`, {
        method: 'POST',
        body: JSON.stringify({ memberType, displayName, email, role, department }),
      });
      const json = await res.json();
      if (!res.ok) setErrorMsg(json.error || 'Gagal menambah anggota.');
      else {
        setOpen(false);
        setDisplayName('');
        setEmail('');
        setDepartment('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (memberId: number, nextRole: WorkspaceRole) => {
    const res = await authFetch(`/api/workspaces/${workspace.id}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    if (!res.ok) {
      const j = await res.json();
      setErrorMsg(j.error || 'Gagal mengubah peran.');
    } else {
      await onRefresh();
    }
  };

  const handleRemoveMember = async (memberId: number) => {
    await authFetch(`/api/workspaces/${workspace.id}/members/${memberId}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Team</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Kelola pengguna terdaftar, undangan email, anggota tanpa akun, dan peran akses (RBAC).
          </p>
        </div>
        {canManageTeam && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
          >
            <UserPlus className="h-4 w-4" />
            <span>Tambah / Undang Anggota</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="border-y border-red-200 bg-red-50/70 px-4 py-2.5 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="overflow-x-auto border-y border-slate-200">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-3 pr-4">Nama</th>
              <th className="px-4 py-3">Tipe Akun</th>
              <th className="px-4 py-3">Email / Departemen</th>
              <th className="px-4 py-3">Peran</th>
              {canManageTeam && <th className="py-3 pl-4 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {members.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-3 pr-4 font-medium text-slate-900">{m.displayName}</td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {m.memberType === 'registered'
                    ? 'Terdaftar'
                    : m.memberType === 'invited'
                      ? 'Menunggu Login'
                      : 'Tanpa Akun'}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {m.email || '-'} {m.department ? `· ${m.department}` : ''}
                </td>
                <td className="px-4 py-3">
                  {canManageTeam && m.role !== 'owner' && m.memberType !== 'non_registered' ? (
                    <select
                      value={m.role}
                      onChange={(e) => handleRoleChange(m.id, e.target.value as WorkspaceRole)}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium focus:border-slate-400 focus:outline-none"
                    >
                      <option value="administrator">Administrator</option>
                      <option value="manager">Manager</option>
                      <option value="self_service">Self service</option>
                      <option value="base">Base</option>
                    </select>
                  ) : (
                    <span className="text-xs font-medium text-slate-800">{ROLE_LABELS[m.role]}</span>
                  )}
                </td>
                {canManageTeam && (
                  <td className="py-3 pl-4 text-right">
                    {m.role !== 'owner' && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m.id)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Role Permissions Reference */}
      <div className="pt-2">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Matriks Peran Workspace</h2>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 border-t border-slate-200 pt-4">
          {(Object.keys(ROLE_LABELS) as WorkspaceRole[]).map((r) => (
            <div key={r}>
              <div className="text-xs font-semibold text-slate-900">{ROLE_LABELS[r]}</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{ROLE_DESCRIPTIONS[r]}</p>
            </div>
          ))}
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Tambah Anggota Tim">
        <form onSubmit={handleAddMember} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMemberType('invited')}
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                memberType === 'invited'
                  ? 'border-[#EF6820] bg-orange-50 text-[#C24E12]'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              Undang Pengguna (Email)
            </button>
            <button
              type="button"
              onClick={() => setMemberType('non_registered')}
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                memberType === 'non_registered'
                  ? 'border-[#EF6820] bg-orange-50 text-[#C24E12]'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              Anggota Tanpa Akun
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Nama Lengkap *</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {memberType === 'invited' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700">Email Google *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Peran</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as WorkspaceRole)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="administrator">Administrator</option>
                  <option value="manager">Manager</option>
                  <option value="self_service">Self service</option>
                  <option value="base">Base</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">Departemen / Divisi</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" disabled={busy} className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white">
              Simpan Anggota
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function WorkspaceSettingsView({
  data,
  onRefresh,
}: {
  data: WorkspaceBootstrap;
  onRefresh: () => Promise<void>;
}) {
  const { workspace, currentMember, customFields, assetModels, categories, members } = data;
  const [name, setName] = useState(workspace.name);
  const [description, setDescription] = useState(workspace.description ?? '');
  const [allowManagerAssetEdit, setAllowManagerAssetEdit] = useState(workspace.allowManagerAssetEdit);
  const [requireBookingApproval, setRequireBookingApproval] = useState(workspace.requireBookingApproval);
  const [defaultCurrency, setDefaultCurrency] = useState(workspace.defaultCurrency);
  const [transferMemberId, setTransferMemberId] = useState('');
  const [msg, setMsg] = useState('');

  // Custom field form
  const [cfName, setCfName] = useState('');
  const [cfType, setCfType] = useState<CustomFieldType>('text');
  const [cfOptions, setCfOptions] = useState('');

  // Asset Model form
  const [modelName, setModelName] = useState('');
  const [modelMaker, setModelMaker] = useState('');
  const [modelNum, setModelNum] = useState('');
  const [modelCat, setModelCat] = useState('');

  const canManage = canPerform(currentMember.role, 'manage_workspace', workspace.allowManagerAssetEdit);
  const isOwner = currentMember.role === 'owner';

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    const res = await authFetch(`/api/workspaces/${workspace.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name,
        description,
        defaultCurrency,
        requireBookingApproval,
        ...(isOwner ? { allowManagerAssetEdit } : {}),
      }),
    });
    const j = await res.json();
    if (!res.ok) setMsg(j.error || 'Gagal menyimpan.');
    else {
      setMsg('Pengaturan workspace tersimpan.');
      await onRefresh();
    }
  };

  const handleTransferOwnership = async () => {
    if (!transferMemberId) return;
    const res = await authFetch(`/api/workspaces/${workspace.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ transferOwnerToMemberId: Number(transferMemberId) }),
    });
    const j = await res.json();
    if (!res.ok) setMsg(j.error || 'Gagal memindahkan kepemilikan.');
    else {
      setMsg('Kepemilikan workspace berhasil dipindahkan.');
      await onRefresh();
    }
  };

  const handleAddCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch(`/api/workspaces/${workspace.id}/custom-fields`, {
      method: 'POST',
      body: JSON.stringify({
        name: cfName,
        fieldType: cfType,
        options: cfType === 'select' ? cfOptions.split(',').map((s) => s.trim()).filter(Boolean) : [],
      }),
    });
    if (res.ok) {
      setCfName('');
      setCfOptions('');
      await onRefresh();
    }
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch(`/api/workspaces/${workspace.id}/asset-models`, {
      method: 'POST',
      body: JSON.stringify({
        name: modelName,
        manufacturer: modelMaker,
        modelNumber: modelNum,
        categoryId: modelCat ? Number(modelCat) : null,
      }),
    });
    if (res.ok) {
      setModelName('');
      setModelMaker('');
      setModelNum('');
      await onRefresh();
    }
  };

  if (!canManage) {
    return (
      <div className="border-y border-slate-200 py-10 text-center text-sm text-slate-600">
        Hanya Owner atau Administrator yang dapat mengubah pengaturan workspace.
      </div>
    );
  }

  const eligibleOwners = members.filter(
    (m) => m.id !== currentMember.id && m.memberType === 'registered' && m.userId,
  );

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Workspace settings</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Pengaturan umum, aturan persetujuan booking, kolom tambahan (custom fields), dan model aset.
        </p>
      </div>

      {msg && (
        <div className="border-y border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm font-medium text-slate-800">
          {msg}
        </div>
      )}

      {/* General & Booking Rules */}
      <form onSubmit={handleSaveGeneral} className="border-t border-slate-200 pt-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Umum & Aturan Booking</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Nama Workspace</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Mata Uang Default</label>
            <select
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            >
              <option value="IDR">IDR (Rupiah)</option>
              <option value="USD">USD ($)</option>
              <option value="SGD">SGD (S$)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Deskripsi</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={requireBookingApproval}
              onChange={(e) => setRequireBookingApproval(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
            />
            <span>Wajibkan persetujuan Admin/Manager sebelum booking dapat di-check out</span>
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={allowManagerAssetEdit}
              onChange={(e) => setAllowManagerAssetEdit(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#EF6820] disabled:opacity-50"
            />
            <span>Izinkan peran Manager mengubah detail aset (khusus pengaturan Owner)</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-md bg-[#EF6820] px-4 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
          >
            Simpan Pengaturan
          </button>
        </div>
      </form>

      {/* Custom Fields */}
      <div className="border-t border-slate-200 pt-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Custom Fields</h2>
        <form onSubmit={handleAddCustomField} className="grid gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            required
            value={cfName}
            onChange={(e) => setCfName(e.target.value)}
            placeholder="Nama kolom"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
          />
          <select
            value={cfType}
            onChange={(e) => setCfType(e.target.value as CustomFieldType)}
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
          >
            <option value="text">Teks</option>
            <option value="select">Pilihan</option>
            <option value="boolean">Ya / Tidak</option>
            <option value="date">Tanggal</option>
            <option value="long_text">Teks Panjang</option>
            <option value="currency">Nominal</option>
            <option value="number">Angka</option>
          </select>
          <input
            type="text"
            disabled={cfType !== 'select'}
            value={cfOptions}
            onChange={(e) => setCfOptions(e.target.value)}
            placeholder="Opsi (pisah koma)"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50 focus:border-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            Tambah Kolom
          </button>
        </form>

        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {customFields.map((cf) => (
            <div key={cf.id} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <span className="font-medium text-slate-900">{cf.name}</span>
                <span className="ml-2 text-xs text-slate-500">({cf.fieldType})</span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await authFetch(`/api/workspaces/${workspace.id}/custom-fields/${cf.id}`, {
                    method: 'DELETE',
                  });
                  await onRefresh();
                }}
                className="text-xs text-red-600 hover:underline"
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Asset Models */}
      <div className="border-t border-slate-200 pt-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Asset Models (Cetakan Aset Sejenis)</h2>
        <form onSubmit={handleAddModel} className="grid gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            required
            value={modelName}
            onChange={(e) => setModelName(e.target.value)}
            placeholder="Nama model"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
          />
          <input
            type="text"
            value={modelMaker}
            onChange={(e) => setModelMaker(e.target.value)}
            placeholder="Pabrikan"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
          />
          <select
            value={modelCat}
            onChange={(e) => setModelCat(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
          >
            <option value="">Kategori...</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            Tambah Model
          </button>
        </form>

        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {assetModels.map((m) => (
            <div key={m.id} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <span className="font-medium text-slate-900">{m.name}</span>
                {m.manufacturer && <span className="ml-2 text-xs text-slate-500">· {m.manufacturer}</span>}
              </div>
              <button
                type="button"
                onClick={async () => {
                  await authFetch(`/api/workspaces/${workspace.id}/asset-models/${m.id}`, {
                    method: 'DELETE',
                  });
                  await onRefresh();
                }}
                className="text-xs text-red-600 hover:underline"
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Ownership Transfer (Owner Only) */}
      {isOwner && eligibleOwners.length > 0 && (
        <div className="border-t border-red-200 pt-6 space-y-3">
          <h2 className="text-sm font-semibold text-red-800">Pemindahan Kepemilikan Workspace</h2>
          <p className="text-xs text-slate-600">
            Memindahkan status Owner ke anggota terdaftar lain akan mengubah peran Anda menjadi Administrator.
          </p>
          <div className="flex flex-wrap gap-3">
            <select
              value={transferMemberId}
              onChange={(e) => setTransferMemberId(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
            >
              <option value="">-- Pilih penerima kepemilikan --</option>
              {eligibleOwners.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.displayName} ({m.email})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!transferMemberId}
              onClick={handleTransferOwnership}
              className="rounded-md bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              Pindahkan Kepemilikan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
