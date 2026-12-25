import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, QrCode, Search, Upload } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type { Asset, Kit, WorkspaceBootstrap } from '../shared/types';
import { StatusBadge } from './ui';

export function QrScannerView({
  data,
  onOpenAsset,
  onOpenKit,
  onRefresh,
}: {
  data: WorkspaceBootstrap;
  onOpenAsset: (id: number) => void;
  onOpenKit: (id: number) => void;
  onRefresh: () => Promise<void>;
}) {
  const { workspace, assets, kits, audits } = data;
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [result, setResult] = useState<{ type: 'asset'; item: Asset } | { type: 'kit'; item: Kit } | null>(
    null,
  );
  const [auditToast, setAuditToast] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const lookupCode = async (rawCode: string) => {
    setLookupError('');
    setAuditToast('');
    const code = rawCode.trim();
    if (!code) return;
    try {
      const res = await authFetch(
        `/api/workspaces/${workspace.id}/scan/${encodeURIComponent(code)}`,
      );
      const json = await res.json();
      if (!res.ok) {
        setResult(null);
        setLookupError(json.error || 'Kode QR tidak ditemukan.');
        return;
      }
      setResult(json);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Gagal memindai kode.');
    }
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanFrame();
        }
      });
    } catch {
      setCameraError(
        'Kamera tidak dapat diakses di browser ini. Anda dapat mengunggah gambar QR atau memasukkan kode label secara manual.',
      );
    }
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qr = jsQR(imageData.data, imageData.width, imageData.height);
        if (qr && qr.data) {
          stopCamera();
          setManualCode(qr.data);
          lookupCode(qr.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const qr = jsQR(imageData.data, imageData.width, imageData.height);
      if (qr?.data) {
        setManualCode(qr.data);
        lookupCode(qr.data);
      } else {
        setLookupError('Tidak ada kode QR yang terbaca pada gambar tersebut.');
      }
    };
    img.src = URL.createObjectURL(file);
  };

  const activeAudit = audits.find((a) => a.status === 'active');

  const handleMarkFoundInAudit = async (assetId: number) => {
    if (!activeAudit) return;
    const res = await authFetch(`/api/workspaces/${workspace.id}/audits/${activeAudit.id}/scan`, {
      method: 'POST',
      body: JSON.stringify({ assetId, scanStatus: 'found' }),
    });
    if (res.ok) {
      setAuditToast(`Aset tercatat dalam audit "${activeAudit.title}".`);
      await onRefresh();
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">QR Scanner</h1>
        <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
          Pindai label QR dari kamera perangkat, unggah foto label, atau ketik kode aset untuk membuka datanya.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Pemindai Kamera</h2>
            <div className="flex items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF6820] px-3 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-[#D95814]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Aktifkan Kamera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                >
                  <CameraOff className="h-3.5 w-3.5" />
                  <span>Matikan Kamera</span>
                </button>
              )}

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                <span>Unggah QR</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>
          </div>

          {cameraError && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              {cameraError}
            </div>
          )}

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 flex items-center justify-center">
            {cameraActive ? (
              <>
                <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
                <div className="pointer-events-none absolute inset-10 rounded-xl border-2 border-[#EF6820]/80" />
              </>
            ) : (
              <div className="text-center text-slate-400 px-6">
                <QrCode className="mx-auto h-10 w-10 text-slate-500" />
                <p className="mt-2 text-xs">
                  Arahkan label QR aset ke kamera atau gunakan pencarian kode di bawah.
                </p>
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookupCode(manualCode);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Ketik kode QR (mis. SHF-CAM001)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-sm font-mono focus:bg-white focus:border-[#EF6820] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Cari
            </button>
          </form>

          {(assets.length > 0 || kits.length > 0) && (
            <div className="pt-1">
              <div className="text-xs text-slate-400 mb-1.5">Contoh kode di workspace ini:</div>
              <div className="flex flex-wrap gap-1.5">
                {assets.slice(0, 4).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setManualCode(a.assetTag);
                      lookupCode(a.assetTag);
                    }}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 hover:border-[#EF6820] hover:bg-white transition-colors"
                  >
                    {a.assetTag}
                  </button>
                ))}
                {kits.slice(0, 2).map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => {
                      setManualCode(k.kitTag);
                      lookupCode(k.kitTag);
                    }}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 hover:border-[#EF6820] hover:bg-white transition-colors"
                  >
                    {k.kitTag}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">
              Hasil Pemindaian
            </h2>

            {lookupError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {lookupError}
              </div>
            )}

            {!result && !lookupError && (
              <p className="mt-4 text-sm text-slate-500">
                Belum ada kode yang dipindai. Data aset atau paket kit akan muncul di sini beserta tombol aksi cepat.
              </p>
            )}

            {result && result.type === 'asset' && (
              <div className="mt-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-medium text-[#EF6820]">{result.item.assetTag}</div>
                    <h3 className="mt-0.5 text-base font-semibold text-slate-900">{result.item.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">{result.item.description || '-'}</p>
                  </div>
                  <StatusBadge status={result.item.status} />
                </div>

                {auditToast && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {auditToast}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpenAsset(result.item.id)}
                    className="rounded-lg bg-[#EF6820] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#D95814]"
                  >
                    Buka Detail & Aksi Aset
                  </button>
                  {activeAudit && (
                    <button
                      type="button"
                      onClick={() => handleMarkFoundInAudit(result.item.id)}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Tandai Found di Audit Aktif
                    </button>
                  )}
                </div>
              </div>
            )}

            {result && result.type === 'kit' && (
              <div className="mt-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-medium text-[#EF6820]">{result.item.kitTag}</div>
                    <h3 className="mt-0.5 text-base font-semibold text-slate-900">{result.item.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">{result.item.description || '-'}</p>
                  </div>
                  <StatusBadge status={result.item.status} />
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpenKit(result.item.id)}
                    className="rounded-lg bg-[#EF6820] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#D95814]"
                  >
                    Buka Detail Kit
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
