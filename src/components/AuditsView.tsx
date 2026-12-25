import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  QrCode,
  XCircle,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  canPerform,
  type AuditScanStatus,
  type WorkspaceBootstrap,
} from '../shared/types';
import { EmptyState, formatDateTimeId, Modal, StatusBadge } from './ui';

export function AuditsView({
  data,
  selectedAuditId,
  onSelectAudit,
  onRefresh,
}: {
  data: WorkspaceBootstrap;
  selectedAuditId: number | null;
  onSelectAudit: (id: number | null) => void;
  onRefresh: () => Promise<void>;
}) {
  const { workspace, currentMember, audits, assets, locations, categories, members } = data;
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Create form
  const [title, setTitle] = useState('');
  const [locationId, setLocationId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [assigneeMemberId, setAssigneeMemberId] = useState<number>(currentMember.id);
  const [startImmediately, setStartImmediately] = useState(true);

  // Scan input inside active audit
  const [scanCode, setScanCode] = useState('');
  const [auditNotes, setAuditNotes] = useState('');

  const canManageAudits = canPerform(
    currentMember.role,
    'manage_audits',
    workspace.allowManagerAssetEdit,
  );

  const activeAudit = selectedAuditId ? audits.find((a) => a.id === selectedAuditId) : null;

  const handleCreateAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/audits`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          locationId: locationId ? Number(locationId) : null,
          categoryId: categoryId ? Number(categoryId) : null,
          assigneeMemberId,
          startImmediately,
        }),
      });
      const json = await res.json();
      if (!res.ok) setErrorMsg(json.error || 'Gagal membuat audit.');
      else {
        setCreateOpen(false);
        setTitle('');
        await onRefresh();
        onSelectAudit(json.id);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleScanItem = async (payload: {
    assetId?: number;
    code?: string;
    scanStatus: AuditScanStatus;
  }) => {
    if (!activeAudit) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/audits/${activeAudit.id}/scan`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) setErrorMsg(json.error || 'Gagal mencatat pemindaian.');
      else {
        setScanCode('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAuditStatus = async (status: 'active' | 'completed' | 'cancelled' | 'archived') => {
    if (!activeAudit) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${workspace.id}/audits/${activeAudit.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status, notes: auditNotes || activeAudit.notes }),
      });
      if (res.ok) await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  if (activeAudit) {
    const counts = {
      pending: activeAudit.items.filter((i) => i.scanStatus === 'pending').length,
      found: activeAudit.items.filter((i) => i.scanStatus === 'found').length,
      missing: activeAudit.items.filter((i) => i.scanStatus === 'missing').length,
      unexpected: activeAudit.items.filter((i) => i.scanStatus === 'unexpected').length,
    };
    const assignee = members.find((m) => m.id === activeAudit.assigneeMemberId);
    const scopeLoc = locations.find((l) => l.id === activeAudit.locationId);
    const scopeCat = categories.find((c) => c.id === activeAudit.categoryId);

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectAudit(null)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-semibold text-slate-900">{activeAudit.title}</h1>
                <StatusBadge status={activeAudit.status} />
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Petugas: {assignee?.displayName ?? '-'} · Cakupan:{' '}
                {scopeLoc?.name ?? 'Semua Lokasi'} / {scopeCat?.name ?? 'Semua Kategori'}
              </div>
            </div>
          </div>

          {canManageAudits && (
            <div className="flex flex-wrap items-center gap-2">
              {activeAudit.status === 'pending' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAuditStatus('active')}
                  className="rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white"
                >
                  Mulai Audit
                </button>
              )}
              {activeAudit.status === 'active' && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAuditStatus('completed')}
                    className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    Selesaikan Audit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAuditStatus('cancelled')}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    Batalkan
                  </button>
                </>
              )}
              {activeAudit.status === 'completed' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAuditStatus('archived')}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                >
                  Arsipkan
                </button>
              )}
            </div>
          )}
        </div>

        {/* Counters */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-xs text-slate-500">Pending</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight text-amber-700 tabular-nums">{counts.pending}</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-xs text-slate-500">Found (Ditemukan)</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">{counts.found}</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-xs text-slate-500">Missing (Hilang)</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight text-red-700 tabular-nums">{counts.missing}</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="text-xs text-slate-500">Unexpected</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight text-violet-700 tabular-nums">{counts.unexpected}</div>
          </div>
        </div>

        {/* Scan Input Bar */}
        {canManageAudits && ['pending', 'active'].includes(activeAudit.status) && (
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!scanCode.trim()) return;
                handleScanItem({ code: scanCode, scanStatus: 'found' });
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <QrCode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#EF6820]" />
                <input
                  type="text"
                  value={scanCode}
                  onChange={(e) => setScanCode(e.target.value)}
                  placeholder="Masukkan / pindai kode QR aset (mis. SHF-LAP002)..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-sm font-mono focus:bg-white focus:border-[#EF6820] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy || !scanCode.trim()}
                className="rounded-lg bg-[#EF6820] px-4 py-2 text-xs font-medium text-white hover:bg-[#D95814] disabled:opacity-50 whitespace-nowrap"
              >
                Catat Pemindaian
              </button>
            </form>
            {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
          </div>
        )}

        {/* Audit Items: Mobile Cards */}
        <div className="md:hidden space-y-2.5">
          {activeAudit.items.map((ai) => {
            const asset = assets.find((a) => a.id === ai.assetId);
            if (!asset) return null;
            return (
              <div key={ai.id} className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-slate-900 truncate">{asset.name}</div>
                    <div className="font-mono text-xs text-slate-500">{asset.assetTag}</div>
                  </div>
                  <StatusBadge status={ai.scanStatus} />
                </div>
                {ai.scannedAt && (
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    Dipindai: {formatDateTimeId(ai.scannedAt)}
                  </div>
                )}
                {canManageAudits && ['pending', 'active'].includes(activeAudit.status) && (
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleScanItem({ assetId: asset.id, scanStatus: 'found' })}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/50 py-1.5 text-xs font-medium text-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Found</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleScanItem({ assetId: asset.id, scanStatus: 'missing' })}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50/50 py-1.5 text-xs font-medium text-red-700"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Missing</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Audit Items: Desktop Table */}
        <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Aset</th>
                <th className="px-4 py-3">Kode QR</th>
                <th className="px-4 py-3">Status Audit</th>
                <th className="px-4 py-3">Waktu Pindai</th>
                {canManageAudits && ['pending', 'active'].includes(activeAudit.status) && (
                  <th className="px-5 py-3 text-right">Tandai Cepat</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeAudit.items.map((ai) => {
                const asset = assets.find((a) => a.id === ai.assetId);
                if (!asset) return null;
                return (
                  <tr key={ai.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-medium text-slate-900">{asset.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{asset.assetTag}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={ai.scanStatus} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                      {ai.scannedAt ? formatDateTimeId(ai.scannedAt) : '-'}
                    </td>
                    {canManageAudits && ['pending', 'active'].includes(activeAudit.status) && (
                      <td className="px-5 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleScanItem({ assetId: asset.id, scanStatus: 'found' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Found</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleScanItem({ assetId: asset.id, scanStatus: 'missing' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Missing</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Notes */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <label className="block text-xs font-medium text-slate-700">Catatan Audit</label>
          <textarea
            rows={2}
            value={auditNotes || activeAudit.notes || ''}
            onChange={(e) => setAuditNotes(e.target.value)}
            placeholder="Tambahkan temuan lapangan atau catatan penyelesaian audit..."
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#EF6820] focus:outline-none"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">Audits</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Pemeriksaan fisik inventaris dengan status Pending, Found, Missing, dan Unexpected.
          </p>
        </div>
        {canManageAudits && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EF6820] px-3.5 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#D95814]"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Audit Baru</span>
          </button>
        )}
      </div>

      {audits.length === 0 ? (
        <EmptyState
          title="Belum ada jadwal audit"
          description="Buat audit berdasarkan lokasi atau kategori untuk memverifikasi kondisi fisik peralatan."
          actionLabel={canManageAudits ? 'Buat Audit Pertama' : undefined}
          onAction={canManageAudits ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <>
          {/* Mobile Audit Cards */}
          <div className="md:hidden space-y-2.5">
            {audits.map((a) => {
              const foundCount = a.items.filter((i) => i.scanStatus === 'found').length;
              const assignee = members.find((m) => m.id === a.assigneeMemberId);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onSelectAudit(a.id)}
                  className="w-full rounded-xl border border-slate-200/80 bg-white p-4 text-left shadow-2xs active:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                      <ClipboardCheck className="h-4 w-4 text-[#EF6820] shrink-0" />
                      <span>{a.title}</span>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                    <span>Petugas: {assignee?.displayName ?? '-'}</span>
                    <span>
                      {foundCount} / {a.items.length} ditemukan
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Desktop Audit Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Judul Audit</th>
                  <th className="px-4 py-3">Petugas</th>
                  <th className="px-4 py-3">Progres Verifikasi</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audits.map((a) => {
                  const foundCount = a.items.filter((i) => i.scanStatus === 'found').length;
                  const assignee = members.find((m) => m.id === a.assigneeMemberId);
                  return (
                    <tr
                      key={a.id}
                      onClick={() => onSelectAudit(a.id)}
                      className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2 font-medium text-slate-900">
                          <ClipboardCheck className="h-3.5 w-3.5 text-[#EF6820] shrink-0" />
                          <span>{a.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{assignee?.displayName ?? '-'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {foundCount} / {a.items.length} aset ditemukan
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Buat Audit Fisik Baru">
        <form onSubmit={handleCreateAudit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Judul Audit *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Audit Bulanan Studio Jakarta"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Cakupan Lokasi</label>
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Semua Lokasi</option>
                {locations.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Cakupan Kategori</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Semua Kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Petugas Audit</label>
            <select
              value={assigneeMemberId}
              onChange={(e) => setAssigneeMemberId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={startImmediately}
              onChange={(e) => setStartImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
            />
            <span>Langsung aktifkan audit sekarang</span>
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white"
            >
              Buat Audit
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
