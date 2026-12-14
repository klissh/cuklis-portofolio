"use client";

import { useEffect, useState } from "react";

interface ImageUploadPreviewProps {
  file: File | null;
  currentUrl?: string | null;
  alt: string;
  fit?: "cover" | "contain";
  stage?: "light" | "dark";
  onClearFile?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default function ImageUploadPreview({
  file,
  currentUrl,
  alt,
  fit = "cover",
  stage = "light",
  onClearFile,
}: ImageUploadPreviewProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const trimmedCurrent = typeof currentUrl === "string" ? currentUrl.trim() : "";
  const previewSrc = objectUrl || trimmedCurrent;
  if (!previewSrc) return null;

  const isNewFile = Boolean(file && objectUrl);
  const frameClass =
    fit === "contain"
      ? stage === "dark"
        ? "h-24 w-36 bg-slate-950/90 p-1 object-contain"
        : "h-20 w-36 bg-white p-2 object-contain"
      : "h-24 w-36 bg-slate-100 object-cover";

  return (
    <div className="mt-2.5 flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- Supports local blob: object URLs and arbitrary external admin image URLs */}
      <img
        src={previewSrc}
        alt={alt}
        className={`${frameClass} shrink-0 rounded-lg border border-slate-200`}
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              isNewFile
                ? "bg-cyan-100 text-cyan-800"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {isNewFile ? "New Upload" : "Current Image"}
          </span>
          {isNewFile && file && (
            <span className="text-xs text-slate-500">
              {formatBytes(file.size)}
            </span>
          )}
        </div>
        {isNewFile && file ? (
          <p className="truncate text-xs font-medium text-slate-700">
            {file.name}
          </p>
        ) : (
          <p className="truncate text-xs text-slate-500">
            Biarkan kosong untuk mempertahankan gambar saat ini.
          </p>
        )}
        {isNewFile && onClearFile && (
          <button
            type="button"
            onClick={onClearFile}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700"
          >
            Hapus file pilihan
          </button>
        )}
      </div>
    </div>
  );
}
