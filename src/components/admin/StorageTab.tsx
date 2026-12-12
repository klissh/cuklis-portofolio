"use client";

import { useState } from "react";
import { FaDatabase } from "react-icons/fa";
import type { NotifyFn } from "@/types/portfolio";

interface StorageTabProps {
  notify: NotifyFn;
}

export default function StorageTab({ notify }: StorageTabProps) {
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [cleanupResult, setCleanupResult] = useState<{
    deletedCount: number;
    message: string;
  } | null>(null);

  const handleStorageCleanup = async (mode: "unused" | "old" = "unused") => {
    try {
      setCleanupLoading(true);
      setCleanupResult(null);

      const res = await fetch("/api/admin/storage-cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, daysOld: 30 }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        deletedCount?: number;
        error?: string;
      };

      if (res.ok) {
        const deletedCount = data.deletedCount || 0;
        const message =
          deletedCount > 0
            ? `Berhasil menghapus ${deletedCount} file yang tidak digunakan!`
            : "Tidak ada file yang perlu dihapus. Storage sudah bersih!";
        notify(message, "success");
        setCleanupResult({ deletedCount, message });
      } else {
        notify(data.error || "Gagal membersihkan storage!", "error");
      }
    } catch {
      notify("Terjadi kesalahan saat membersihkan storage!", "error");
    } finally {
      setCleanupLoading(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
      <div className="mb-6">
        <h2 className="font-bold text-slate-900 text-base sm:text-lg">
          Storage Management
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Kelola file yang tersimpan di Supabase Storage agar bucket tetap hemat.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-base mb-2 flex items-center gap-2">
              <FaDatabase className="text-cyan-600" />
              <span>Cleanup File Tidak Terpakai</span>
            </h3>
            <p className="text-slate-600 mb-5 text-sm leading-relaxed">
              Hapus file di storage yang tidak lagi direferensikan oleh
              project, certificate, experience, maupun profile.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleStorageCleanup("unused")}
            disabled={cleanupLoading}
            className="inline-flex min-h-[40px] w-fit items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            {cleanupLoading ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <FaDatabase size={13} />
                <span>Cleanup Unused Files</span>
              </>
            )}
          </button>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-base mb-2 flex items-center gap-2">
              <FaDatabase className="text-amber-600" />
              <span>Cleanup File Lama (&gt;30 Hari)</span>
            </h3>
            <p className="text-slate-600 mb-5 text-sm leading-relaxed">
              Hapus file tidak terpakai yang sudah berumur lebih dari 30 hari di
              seluruh bucket publik.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleStorageCleanup("old")}
            disabled={cleanupLoading}
            className="inline-flex min-h-[40px] w-fit items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 disabled:cursor-not-allowed px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            {cleanupLoading ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <FaDatabase size={13} />
                <span>Cleanup Old Files</span>
              </>
            )}
          </button>
        </div>
      </div>

      {cleanupResult && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <h4 className="font-bold text-emerald-900 text-sm mb-1">
            Hasil Cleanup
          </h4>
          <p className="text-emerald-800 text-sm">
            <strong>{cleanupResult.deletedCount}</strong> file berhasil dihapus —{" "}
            {cleanupResult.message}
          </p>
        </div>
      )}

      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <h4 className="font-bold text-slate-800 text-sm mb-2">
          Informasi Storage
        </h4>
        <ul className="text-slate-600 text-xs sm:text-sm space-y-1.5">
          <li>
            • File lama milik record yang dihapus dibersihkan otomatis setelah
            menghapus project, certificate, atau experience.
          </li>
          <li>
            • Cleanup manual dapat dijalankan kapan saja melalui tombol di atas
            (endpoint dilindungi sesi admin).
          </li>
          <li>• File yang sudah dihapus tidak dapat dikembalikan.</li>
        </ul>
      </div>
    </section>
  );
}
