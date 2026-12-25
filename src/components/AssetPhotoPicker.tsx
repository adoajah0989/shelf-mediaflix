import React, { useEffect, useState } from 'react';
import { Check, Image as ImageIcon, Trash2 } from 'lucide-react';
import { PRESET_PHOTOS } from '../lib/assetPhotos';

export function AssetPhotoPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (url: string) => void;
}) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [value]);

  const hasPhoto = Boolean(value.trim()) && !broken;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        {/* Live preview */}
        <div className="relative flex aspect-[4/3] w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:w-36">
          {hasPhoto ? (
            <img
              src={value.trim()}
              alt="Pratinjau foto aset"
              referrerPolicy="no-referrer"
              onError={() => setBroken(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-slate-400">
              <ImageIcon className="h-5 w-5" />
              <span className="text-[10px]">{broken ? 'Gagal memuat gambar' : 'Belum ada foto'}</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <label className="block text-xs font-medium text-slate-700">URL Foto</label>
          <input
            type="text"
            inputMode="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... atau /src/assets/images/..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm transition-shadow focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
          />
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] text-slate-400">Tempel URL gambar atau pilih preset di bawah.</p>
            {value.trim() !== '' && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors"
              >
                <Trash2 className="h-3 w-3" />
                <span>Hapus foto</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Preset Foto
        </div>
        <div className="grid grid-cols-4 gap-2">
          {PRESET_PHOTOS.map((preset) => {
            const selected = value.trim() === preset.url;
            return (
              <button
                key={preset.url}
                type="button"
                onClick={() => onChange(preset.url)}
                title={preset.label}
                aria-pressed={selected}
                className={`group relative aspect-[4/3] overflow-hidden rounded-lg border-2 transition-all ${
                  selected
                    ? 'border-brand-500 ring-2 ring-brand-500/20'
                    : 'border-slate-200 hover:border-brand-300'
                }`}
              >
                <img
                  src={preset.url}
                  alt={preset.label}
                  className="h-full w-full object-cover"
                />
                {selected && (
                  <span className="absolute inset-0 flex items-center justify-center bg-brand-600/35">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-brand-600 shadow">
                      <Check className="h-3 w-3" />
                    </span>
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-slate-950/80 to-transparent px-1.5 pb-1 pt-4 text-left text-[9px] font-medium text-white">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
