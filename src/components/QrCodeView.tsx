import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer } from 'lucide-react';

export function QrCodeGraphic({ value, size = 140 }: { value: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs text-slate-400"
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`Kode QR ${value}`}
      style={{ width: size, height: size }}
      className="rounded-lg border border-slate-200 bg-white p-1"
    />
  );
}

export function PrintableQrLabel({
  code,
  title,
  subtitle,
  workspaceName,
}: {
  code: string;
  title: string;
  subtitle?: string;
  workspaceName: string;
}) {
  return (
    <div className="space-y-4">
      <div
        id="qr-print-area"
        className="flex items-center gap-4 rounded-xl border border-slate-300 bg-white p-4"
      >
        <QrCodeGraphic value={`shelf://tag/${code}`} size={112} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-slate-500">{workspaceName}</div>
          <div className="mt-0.5 truncate text-base font-semibold text-slate-900">{title}</div>
          {subtitle && <div className="mt-0.5 truncate text-xs text-slate-600">{subtitle}</div>}
          <div className="mt-2 font-mono text-xs font-medium tracking-wide text-[#EF6820]">
            {code}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-medium text-white hover:bg-[#D95814] transition-colors"
        >
          <Printer className="h-4 w-4" />
          <span>Cetak Label QR</span>
        </button>
      </div>
    </div>
  );
}
