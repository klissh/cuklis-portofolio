"use client";

import { useCallback, useEffect, useState } from "react";
import { MdDelete, MdEdit } from "react-icons/md";
import ModalForm from "@/components/ModalForm";
import SearchBar from "@/components/admin/SearchBar";
import Pagination from "@/components/admin/Pagination";
import ConfirmDeleteModal from "@/components/admin/ConfirmDeleteModal";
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

export default function CertificatesTab({ notify }: CertificatesTabProps) {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [certificateForm, setCertificateForm] = useState<Partial<Certificate>>({});
  const [editCertificateId, setEditCertificateId] = useState<number | null>(null);
  const [certificateLoading, setCertificateLoading] = useState(false);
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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const trimmedLink = typeof certificateForm.link === "string" ? certificateForm.link.trim() : "";
    if (trimmedLink && !isSafeHttpUrl(trimmedLink)) {
      notify("Certificate Link harus berupa URL http(s) yang valid.", "error");
      return;
    }

    let imageUrl = certificateForm.image || "";

    if (certificateImageFile) {
      try {
        imageUrl = await uploadAdminFile(certificateImageFile, "certificate-images");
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

    try {
      const isEdit = certificateFormMode === "edit" && editCertificateId !== null;
      const res = await fetch(
        isEdit ? `/api/certificates/${editCertificateId}` : "/api/certificates",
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
      notify("Certificate berhasil dihapus!", "error");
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
      <div className="bg-white rounded-2xl shadow-xl p-6 border border-blue-200">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <h3 className="font-bold text-blue-800 text-lg">Daftar Certificate</h3>
          <button
            type="button"
            className="bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg font-bold flex items-center gap-2"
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

        <div className="mb-4">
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
          <div className="py-8 text-center text-blue-700 font-semibold">Loading...</div>
        ) : filteredCertificates.length === 0 ? (
          <div className="py-8 text-center text-gray-400 font-semibold">
            {certificateSearch
              ? "Tidak ada certificate yang cocok dengan pencarian."
              : "Belum ada certificate."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-base border border-blue-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-blue-200 text-blue-900 font-bold">
                  <th className="p-3 px-6 text-left min-w-[200px]">Title</th>
                  <th className="p-3 px-4 text-center w-32">Link</th>
                  <th className="p-3 px-4 text-center w-28">Image</th>
                  <th className="p-3 px-4 text-center w-36">Action</th>
                </tr>
              </thead>
              <tbody>
                {paginatedCertificates.map((c, i) => (
                  <tr
                    key={c.id}
                    className={
                      (i % 2 === 0 ? "bg-white" : "bg-blue-50") +
                      " border-b border-blue-200 hover:bg-blue-100 transition"
                    }
                  >
                    <td className="p-3 px-6 font-semibold text-blue-900 align-middle">
                      <div>{c.title}</div>
                      {(c.issuer || c.issued_year || c.credential_id) && (
                        <div className="mt-1 text-xs font-normal text-gray-600">
                          {[c.issuer, c.issued_year].filter(Boolean).join(" · ")}
                          {c.credential_id ? ` — ID: ${c.credential_id}` : ""}
                        </div>
                      )}
                    </td>
                    <td className="p-3 px-4 text-center align-middle">
                      {c.link && (
                        <a
                          href={c.link}
                          className="text-cyan-700 underline"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Visit
                        </a>
                      )}
                    </td>
                    <td className="p-3 px-4 text-center align-middle">
                      {c.image && (
                        // eslint-disable-next-line @next/next/no-img-element -- Admin preview supports arbitrary external image URLs outside next.config.ts remotePatterns
                        <img
                          src={c.image}
                          alt="Certificate"
                          className="w-12 h-12 object-cover rounded border border-blue-200 mx-auto"
                        />
                      )}
                    </td>
                    <td className="p-3 px-4 text-center align-middle">
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          type="button"
                          className="flex items-center bg-yellow-500 hover:bg-yellow-600 text-white px-3 py-2 rounded-lg font-semibold text-sm gap-1"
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
                          <MdEdit size={18} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="flex items-center bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg font-semibold text-sm gap-1"
                          onClick={() => {
                            setShowDeleteModal(true);
                            setCertificateIdToDelete(c.id);
                          }}
                          title="Delete"
                        >
                          <MdDelete size={18} />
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
            onClose={() => {
              setShowCertificateForm(false);
              setEditCertificateId(null);
              setCertificateForm({});
              setCertificateImageFile(null);
            }}
          >
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label className="text-blue-900 font-bold mb-1 block">Title</label>
                <input
                  type="text"
                  name="title"
                  placeholder="Title"
                  value={certificateForm.title || ""}
                  onChange={handleFieldChange}
                  required
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-blue-900 font-bold mb-1 block">
                    Issuer (Opsional)
                  </label>
                  <input
                    type="text"
                    name="issuer"
                    placeholder="e.g. Google, Dicoding, Coursera"
                    value={certificateForm.issuer || ""}
                    onChange={handleFieldChange}
                    className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                  />
                </div>
                <div>
                  <label className="text-blue-900 font-bold mb-1 block">
                    Issued Year (Opsional)
                  </label>
                  <input
                    type="text"
                    name="issued_year"
                    placeholder="e.g. 2026"
                    value={certificateForm.issued_year || ""}
                    onChange={handleFieldChange}
                    className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                  />
                </div>
              </div>

              <div>
                <label className="text-blue-900 font-bold mb-1 block">
                  Credential ID (Opsional)
                </label>
                <input
                  type="text"
                  name="credential_id"
                  placeholder="e.g. GGL-2026-XYZ"
                  value={certificateForm.credential_id || ""}
                  onChange={handleFieldChange}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>

              <div>
                <label className="text-blue-900 font-bold mb-1 block">Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setCertificateImageFile(e.target.files[0]);
                    }
                  }}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>
              <div>
                <label className="text-blue-900 font-bold mb-1 block">
                  Certificate Link
                </label>
                <input
                  type="url"
                  name="link"
                  placeholder="https://..."
                  value={certificateForm.link || ""}
                  onChange={handleFieldChange}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  type="submit"
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold text-lg shadow"
                >
                  {certificateFormMode === "edit" ? "Update" : "Add"} Certificate
                </button>
                <button
                  type="button"
                  className="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg font-bold text-lg shadow"
                  onClick={() => {
                    setShowCertificateForm(false);
                    setEditCertificateId(null);
                    setCertificateForm({});
                    setCertificateImageFile(null);
                  }}
                >
                  Cancel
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
