import React, { useState } from 'react';
import { ArrowRight, CalendarCheck2, Check, LogOut, QrCode, ShieldCheck } from 'lucide-react';
import { signInWithGoogle, logOut, authFetch } from '../lib/firebase';
import type { UserProfile, WorkspaceSummary } from '../shared/types';
import { BrandMark } from './ui';

export function SignInScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
      <div aria-hidden className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-brand-500/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="relative mx-auto w-full max-w-5xl grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7 space-y-6">
          <BrandMark tone="onDark" />

          <h1 className="text-3xl sm:text-[44px] font-semibold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
            Pelacakan aset dan peminjaman peralatan dalam{' '}
            <span className="text-brand-400">satu ruang kerja</span>.
          </h1>
          <p className="max-w-xl text-sm sm:text-[15px] leading-relaxed text-slate-400">
            Kelola barang apa yang dimiliki tim, di mana lokasinya, siapa yang sedang memegang,
            dan kapan peralatan dijadwalkan untuk dipakai — optimal di ponsel maupun desktop.
          </p>

          <div className="grid gap-4 sm:grid-cols-3 pt-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300 ring-1 ring-white/10">
                  <QrCode className="h-4 w-4" />
                </span>
                <span>Label QR & Audit</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Pindai label dari kamera untuk cek lokasi, custody, dan pemeriksaan fisik.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300 ring-1 ring-white/10">
                  <CalendarCheck2 className="h-4 w-4" />
                </span>
                <span>Booking Terjadwal</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Cegah bentrok jadwal otomatis dan dukung check-in bertahap.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300 ring-1 ring-white/10">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span>Peran & Akses</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Kontrol akses server untuk Owner, Admin, Manager, Self service, dan Base.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-white/60 bg-white p-6 sm:p-8 shadow-2xl ring-1 ring-black/5">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Masuk ke Workspace</h2>
            <p className="mt-1 text-sm text-slate-500">
              Gunakan akun Google Anda untuk mengakses atau membuat workspace tim.
            </p>

            {error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleLogin}
              className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-brand-500 to-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-brand hover:brightness-105 active:scale-[0.99] disabled:opacity-60 transition-all"
            >
              <span>{loading ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Jika Anda diundang oleh admin tim melalui email, akses workspace akan otomatis
              tertaut setelah Anda masuk.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceOnboarding({
  user,
  onCreated,
}: {
  user: UserProfile;
  onCreated: (ws: WorkspaceSummary) => void;
}) {
  const [name, setName] = useState('Tim Produksi & Operasional');
  const [description, setDescription] = useState('Inventaris peralatan studio, kamera, audio, dan IT.');
  const [withSampleData, setWithSampleData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await authFetch('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name, description, withSampleData }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal membuat workspace.');
        setSubmitting(false);
        return;
      }
      onCreated(data.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-elevated ring-1 ring-slate-900/5">
        <div className="flex items-center justify-between pb-5 border-b border-slate-200/80">
          <BrandMark />
          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>

        <h1 className="mt-6 text-xl font-semibold tracking-tight text-slate-900">Buat Workspace Pertama</h1>
        <p className="mt-1 text-sm text-slate-500">
          Masuk sebagai <span className="font-medium text-slate-700">{user.email}</span>. Data aset,
          kit, anggota tim, dan booking terpisah per workspace.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Nama Workspace</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Studio Media Jakarta"
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 transition-shadow"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Deskripsi Singkat</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 transition-shadow"
            />
          </div>

          <label className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-all ${withSampleData ? 'border-brand-300 bg-brand-50' : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'}`}>
            <input
              type="checkbox"
              checked={withSampleData}
              onChange={(e) => setWithSampleData(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <div className="text-sm">
              <div className="font-medium text-slate-900 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-brand-600" />
                <span>Isi contoh peralatan & alur siap pakai</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Menambahkan contoh kamera, laptop, stok kabel, kit, booking, dan audit aktif agar
                Anda bisa langsung mencoba seluruh fitur.
              </p>
            </div>
          </label>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-b from-brand-500 to-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-brand hover:brightness-105 active:scale-[0.99] disabled:opacity-60 transition-all"
          >
            {submitting ? 'Menyiapkan Workspace...' : 'Buat & Buka Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
}
