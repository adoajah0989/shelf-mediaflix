import React, { useState } from 'react';
import { ArrowRight, Boxes, Check, LogOut, QrCode, ShieldCheck, CalendarCheck2 } from 'lucide-react';
import { signInWithGoogle, logOut, authFetch } from '../lib/firebase';
import type { UserProfile, WorkspaceSummary } from '../shared/types';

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
    <div className="min-h-screen bg-white flex flex-col justify-center px-6 py-14">
      <div className="mx-auto w-full max-w-5xl grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EF6820] text-white">
              <Boxes className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold tracking-tight text-slate-900">Shelf</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
            Pelacakan aset dan peminjaman peralatan dalam satu ruang kerja.
          </h1>
          <p className="max-w-xl text-[15px] leading-relaxed text-slate-500">
            Kelola barang apa yang dimiliki tim, di mana lokasinya, siapa yang sedang memegang,
            dan kapan peralatan dijadwalkan untuk dipakai.
          </p>

          <div className="grid gap-6 sm:grid-cols-3 pt-4 border-t border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <QrCode className="h-4 w-4 text-[#EF6820]" />
                <span>Label QR & Audit</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Pindai label dari kamera untuk cek lokasi, custody, dan pemeriksaan fisik.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <CalendarCheck2 className="h-4 w-4 text-[#EF6820]" />
                <span>Booking Terjadwal</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Cegah bentrok jadwal otomatis dan dukung check-in bertahap.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <ShieldCheck className="h-4 w-4 text-[#EF6820]" />
                <span>Peran & Akses Ketat</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Kontrol akses server untuk Owner, Admin, Manager, Self service, dan Base.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 lg:border-l lg:border-slate-200 lg:pl-10">
          <div className="py-2">
            <h2 className="text-lg font-semibold text-slate-900">Masuk ke Workspace</h2>
            <p className="mt-1 text-sm text-slate-500">
              Gunakan akun Google Anda untuk mengakses atau membuat workspace tim.
            </p>

            {error && (
              <div className="mt-4 border-y border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleLogin}
              className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#EF6820] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#D95814] disabled:opacity-60 transition-colors"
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
    <div className="min-h-screen bg-white flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-between pb-5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EF6820] text-white">
              <Boxes className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold text-slate-900">Shelf</span>
          </div>
          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>

        <h1 className="mt-6 text-xl font-semibold text-slate-900">Buat Workspace Pertama</h1>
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
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-[#EF6820] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Deskripsi Singkat</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-[#EF6820] focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-3 border-y border-slate-200 py-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={withSampleData}
              onChange={(e) => setWithSampleData(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#EF6820] focus:ring-[#EF6820]"
            />
            <div className="text-sm">
              <div className="font-medium text-slate-900 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#EF6820]" />
                <span>Isi contoh peralatan & alur siap pakai</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Menambahkan contoh kamera, laptop, stok kabel, kit, booking, dan audit aktif agar
                Anda bisa langsung mencoba seluruh fitur.
              </p>
            </div>
          </label>

          {error && (
            <div className="border-y border-red-200 bg-red-50/70 px-3.5 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#EF6820] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#D95814] disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Menyiapkan Workspace...' : 'Buat & Buka Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
}
