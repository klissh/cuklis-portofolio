"use client";

import { useCallback, useEffect, useState } from "react";
import { MdDelete, MdEdit } from "react-icons/md";
import ModalForm from "@/components/ModalForm";
import SearchBar from "@/components/admin/SearchBar";
import Pagination from "@/components/admin/Pagination";
import ConfirmDeleteModal from "@/components/admin/ConfirmDeleteModal";
import ImageUploadPreview from "@/components/admin/ImageUploadPreview";
import { isSafeHttpUrl } from "@/utils/urlValidation";
import {
  ADMIN_PAGE_SIZE,
  uploadAdminFile,
  type Certificate,
  type NotifyFn,
} from "@/types/portfolio";

interface CertificatesTabProps {
  notify: NotifyFn;
}

const INPUT_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
const LABEL_CLS = "block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5";
const FILE_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";

export default function CertificatesTab({ notify }: CertificatesTabProps) {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [certificateForm, setCertificateForm] = useState<Partial<Certificate>>({});
  const [editCertificateId, setEditCertificateId] = useState<number | null>(null);
  const [certificateLoading, setCertificateLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [certificateSearch, setCertificateSearch] = useState("");
  const [certificatePage, setCertificatePage] = useState(1);
  const [certificateImageFile, setCertificateImageFile] = useState<File | null>(null);
  const [showCertificateForm, setShowCertificateForm] = useState(false);
  const [certificateFormMode, setCertificateFormMode] = useState<"add" | "edit">("add");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [certificateIdToDelete, setCertificateIdToDelete] = useState<number | null>(null);

  const fetchCertificates = useCallback(async () => {
    setCertificateLoading(true);
    try {
      const res = await fetch("/api/certificates");
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data)) {
        notify("Gagal memuat daftar certificate!", "error");
        setCertificates([]);
      } else {
        setCertificates(data);
      }
    } catch {
      notify("Terjadi kesalahan jaringan saat memuat certificate!", "error");
      setCertificates([]);
    } finally {
      setCertificateLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);

  const handleFieldChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCertificateForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const resetForm = () => {
    if (isSubmitting) return;
    setShowCertificateForm(false);
    setEditCertificateId(null);
    setCertificateForm({});
    setCertificateImageFile(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedLink =
      typeof certificateForm.link === "string"
        ? certificateForm.link.trim()
        : "";
    if (trimmedLink && !isSafeHttpUrl(trimmedLink)) {
      notify("Certificate Link harus berupa URL http(s) yang valid.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      let imageUrl = certificateForm.image || "";

      if (certificateImageFile) {
        try {
          imageUrl = await uploadAdminFile(
            certificateImageFile,
            "certificate-images"
          );
        } catch (err) {
          notify(
            err instanceof Error
              ? err.message
              : "Gagal mengupload gambar certificate!",
            "error"
          );
          return;
        }
      }

      const payload = { ...certificateForm, image: imageUrl, link: trimmedLink };
      const isEdit =
        certificateFormMode === "edit" && editCertificateId !== null;
      const res = await fetch(
        isEdit
          ? `/api/certificates/${editCertificateId}`
          : "/api/certificates",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        notify(errData?.error || "Gagal menyimpan certificate!", "error");
        return;
      }

      notify(
        isEdit
          ? "Berhasil mengedit certificate!"
          : "Berhasil menambah certificate!",
        "success"
      );
      setCertificateForm({});
      setCertificateImageFile(null);
      setEditCertificateId(null);
      setShowCertificateForm(false);
      fetchCertificates();
    } catch {
      notify("Terjadi kesalahan saat menyimpan certificate!", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (certificateIdToDelete === null) return;
    try {
      const res = await fetch(`/api/certificates/${certificateIdToDelete}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        notify(errData?.error || "Gagal menghapus certificate!", "error");
        return;
      }
      notify("Certificate berhasil dihapus!", "success");
      setShowDeleteModal(false);
      setCertificateIdToDelete(null);
      fetchCertificates();
    } catch {
      notify("Terjadi kesalahan saat menghapus certificate!", "error");
    }
  };

  const filteredCertificates = certificates.filter((c) => {
    const q = certificateSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title?.toLowerCase().includes(q) ||
      c.issuer?.toLowerCase().includes(q) ||
      c.credential_id?.toLowerCase().includes(q)
    );
  });

  const certificateTotalPages = Math.max(
    1,
    Math.ceil(filteredCertificates.length / ADMIN_PAGE_SIZE)
  );
  const paginatedCertificates = filteredCertificates.slice(
    (certificatePage - 1) * ADMIN_PAGE_SIZE,
    certificatePage * ADMIN_PAGE_SIZE
  );

  useEffect(() => {
    if (certificatePage > certificateTotalPages) {
      setCertificatePage(certificateTotalPages);
    }
  }, [certificatePage, certificateTotalPages]);

  return (
    <section>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div>
            <h2 className="font-bold text-slate-900 text-base sm:text-lg">
              Daftar Certificate
            </h2>
            <p className="text-xs text-slate-500">
              Total {certificates.length} sertifikasi tersimpan
            </p>
          </div>
          <button
            type="button"
            className="min-h-[40px] rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 text-sm font-semibold transition-colors"
            onClick={() => {
              setShowCertificateForm(true);
              setCertificateFormMode("add");
              setEditCertificateId(null);
              setCertificateForm({});
              setCertificateImageFile(null);
            }}
          >
            + Tambah Certificate
          </button>
        </div>

        <div className="mb-5">
          <SearchBar
            value={certificateSearch}
            onChange={(v) => {
              setCertificateSearch(v);
              setCertificatePage(1);
            }}
            placeholder="Cari berdasarkan judul, penerbit, atau credential ID..."
          />
        </div>

        {certificateLoading ? (
          <div className="py-10 text-center text-sm font-medium text-slate-500">
            Memuat daftar certificate...
          </div>
        ) : filteredCertificates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            {certificateSearch
              ? "Tidak ada certificate yang cocok dengan pencarian."
              : "Belum ada certificate."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4 min-w-[220px]">Title & Issuer</th>
                  <th className="py-3 px-4 text-center w-28">Link</th>
                  <th className="py-3 px-4 text-center w-24">Image</th>
                  <th className="py-3 px-4 text-center w-36">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedCertificates.map((c) => (
                  <tr
                    key={c.id}
                    className="bg-white hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-slate-900 align-middle">
                      <div>{c.title}</div>
                      {(c.issuer || c.issued_year || c.credential_id) && (
                        <div className="mt-1 text-xs font-normal text-slate-500">
                          {[c.issuer, c.issued_year].filter(Boolean).join(" · ")}
                          {c.credential_id ? ` — ID: ${c.credential_id}` : ""}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center align-middle">
                      {c.link && (
                        <a
                          href={c.link}
                          className="text-xs font-semibold text-cyan-700 hover:text-cyan-800 underline"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Verify ↗
                        </a>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center align-middle">
                      {c.image && (
                        // eslint-disable-next-line @next/next/no-img-element -- Admin preview supports arbitrary external image URLs outside next.config.ts remotePatterns
                        <img
                          src={c.image}
                          alt={c.title || "Certificate"}
                          className="w-14 h-10 object-cover rounded-lg border border-slate-200 mx-auto bg-slate-100"
                        />
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center align-middle">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 text-xs font-semibold transition-colors"
                          onClick={() => {
                            setShowCertificateForm(true);
                            setCertificateFormMode("edit");
                            setCertificateForm({
                              title: c.title,
                              image: c.image,
                              link: c.link,
                              issuer: c.issuer || "",
                              issued_year: c.issued_year || "",
                              credential_id: c.credential_id || "",
                            });
                            setEditCertificateId(c.id);
                            setCertificateImageFile(null);
                          }}
                          title="Edit"
                        >
                          <MdEdit size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1.5 text-xs font-semibold transition-colors"
                          onClick={() => {
                            setShowDeleteModal(true);
                            setCertificateIdToDelete(c.id);
                          }}
                          title="Hapus"
                        >
                          <MdDelete size={14} />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={certificatePage}
          totalItems={filteredCertificates.length}
          pageSize={ADMIN_PAGE_SIZE}
          onPageChange={setCertificatePage}
        />

        {showCertificateForm && (
          <ModalForm
            title={
              certificateFormMode === "add"
                ? "Tambah Certificate"
                : "Edit Certificate"
            }
            onClose={resetForm}
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className={LABEL_CLS}>Title</label>
                <input
                  type="text"
                  name="title"
                  placeholder="Certificate title"
                  value={certificateForm.title || ""}
                  onChange={handleFieldChange}
                  required
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLS}>Issuer (Opsional)</label>
                  <input
                    type="text"
                    name="issuer"
                    placeholder="e.g. Google, Dicoding, Coursera"
                    value={certificateForm.issuer || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Issued Year (Opsional)</label>
                  <input
                    type="text"
                    name="issued_year"
                    placeholder="e.g. 2026"
                    value={certificateForm.issued_year || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>Credential ID (Opsional)</label>
                <input
                  type="text"
                  name="credential_id"
                  placeholder="e.g. GGL-2026-XYZ"
                  value={certificateForm.credential_id || ""}
                  onChange={handleFieldChange}
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Certificate Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setCertificateImageFile(e.target.files[0]);
                    }
                  }}
                  className={FILE_CLS}
                />
                <ImageUploadPreview
                  file={certificateImageFile}
                  currentUrl={certificateForm.image}
                  alt="Certificate preview"
                  fit="cover"
                  onClearFile={() => setCertificateImageFile(null)}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Certificate Verification Link</label>
                <input
                  type="url"
                  name="link"
                  placeholder="https://..."
                  value={certificateForm.link || ""}
                  onChange={handleFieldChange}
                  className={INPUT_CLS}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={resetForm}
                  className="min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed px-5 py-2 text-sm font-semibold text-white transition-colors"
                >
                  {isSubmitting
                    ? "Saving..."
                    : certificateFormMode === "edit"
                      ? "Update Certificate"
                      : "Add Certificate"}
                </button>
              </div>
            </form>
          </ModalForm>
        )}

        <ConfirmDeleteModal
          isOpen={showDeleteModal}
          message="Yakin ingin menghapus certificate ini?"
          onConfirm={confirmDelete}
          onCancel={() => {
            setShowDeleteModal(false);
            setCertificateIdToDelete(null);
          }}
        />
      </div>
    </section>
  );
}
