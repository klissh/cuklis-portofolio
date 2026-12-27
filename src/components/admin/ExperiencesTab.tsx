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
  type Experience,
  type NotifyFn,
} from "@/types/portfolio";

interface ExperiencesTabProps {
  notify: NotifyFn;
}

const INPUT_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
const LABEL_CLS = "block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5";
const FILE_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";

export default function ExperiencesTab({ notify }: ExperiencesTabProps) {
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [expForm, setExpForm] = useState<Partial<Experience>>({});
  const [editExpId, setEditExpId] = useState<number | null>(null);
  const [expLoading, setExpLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [experienceSearch, setExperienceSearch] = useState("");
  const [experiencePage, setExperiencePage] = useState(1);
  const [expImageFile, setExpImageFile] = useState<File | null>(null);
  const [showExpForm, setShowExpForm] = useState(false);
  const [expFormMode, setExpFormMode] = useState<"add" | "edit">("add");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [expIdToDelete, setExpIdToDelete] = useState<number | null>(null);

  const fetchExperiences = useCallback(async () => {
    setExpLoading(true);
    try {
      const res = await fetch("/api/experiences");
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data)) {
        notify("Gagal memuat daftar experience!", "error");
        setExperiences([]);
      } else {
        setExperiences(data);
      }
    } catch {
      notify("Terjadi kesalahan jaringan saat memuat experience!", "error");
      setExperiences([]);
    } finally {
      setExpLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchExperiences();
  }, [fetchExperiences]);

  const handleFieldChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setExpForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const resetForm = () => {
    if (isSubmitting) return;
    setShowExpForm(false);
    setEditExpId(null);
    setExpForm({});
    setExpImageFile(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedLink =
      typeof expForm.link === "string" ? expForm.link.trim() : "";
    if (trimmedLink && !isSafeHttpUrl(trimmedLink)) {
      notify("Link harus berupa URL http(s) yang valid.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      let imageUrl = expForm.image || "";

      if (expImageFile) {
        try {
          imageUrl = await uploadAdminFile(expImageFile, "experience-images");
        } catch (err) {
          notify(
            err instanceof Error
              ? err.message
              : "Gagal mengupload gambar experience!",
            "error"
          );
          return;
        }
      }

      let order = expForm.order;
      if (order === undefined || order === null) {
        const maxOrder =
          experiences.length > 0
            ? Math.max(...experiences.map((exp) => exp.order ?? 0))
            : 0;
        order = maxOrder + 1;
      }

      const payload = { ...expForm, image: imageUrl, link: trimmedLink, order };
      const isEdit = expFormMode === "edit" && editExpId !== null;
      const res = await fetch(
        isEdit ? `/api/experiences/${editExpId}` : "/api/experiences",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        notify(
          data?.error ||
            (isEdit
              ? "Gagal mengedit experience!"
              : "Gagal menambah experience!"),
          "error"
        );
        return;
      }

      notify(
        isEdit
          ? "Berhasil mengedit experience!"
          : "Berhasil menambah experience!",
        "success"
      );
      setShowExpForm(false);
      setEditExpId(null);
      setExpForm({});
      setExpImageFile(null);
      fetchExperiences();
    } catch {
      notify("Terjadi kesalahan saat menyimpan experience!", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReorder = async (trueIndex: number, direction: -1 | 1) => {
    const targetIndex = trueIndex + direction;
    if (targetIndex < 0 || targetIndex >= experiences.length) return;

    const current = experiences[trueIndex];
    const neighbor = experiences[targetIndex];
    const hasNullOrDuplicateOrder =
      experiences.some(
        (item) => item.order === null || item.order === undefined
      ) ||
      new Set(experiences.map((item) => item.order)).size !==
        experiences.length ||
      current.order === neighbor.order;

    try {
      if (hasNullOrDuplicateOrder) {
        const reordered = [...experiences];
        reordered[trueIndex] = neighbor;
        reordered[targetIndex] = current;

        const updates = reordered
          .map((item, idx) => ({ item, nextOrder: idx + 1 }))
          .filter(({ item, nextOrder }) => item.order !== nextOrder);

        const responses = await Promise.all(
          updates.map(({ item, nextOrder }) =>
            fetch(`/api/experiences/${item.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...item, order: nextOrder }),
            })
          )
        );

        if (responses.some((r) => !r.ok)) {
          notify("Gagal mengubah urutan experience!", "error");
          return;
        }
      } else {
        const responses = await Promise.all([
          fetch(`/api/experiences/${current.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...current, order: neighbor.order }),
          }),
          fetch(`/api/experiences/${neighbor.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...neighbor, order: current.order }),
          }),
        ]);

        if (responses.some((r) => !r.ok)) {
          notify("Gagal mengubah urutan experience!", "error");
          return;
        }
      }

      fetchExperiences();
    } catch {
      notify("Terjadi kesalahan saat mengubah urutan experience!", "error");
    }
  };

  const confirmDelete = async () => {
    if (expIdToDelete === null) return;
    try {
      const res = await fetch(`/api/experiences/${expIdToDelete}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        notify(errData?.error || "Gagal menghapus experience!", "error");
        return;
      }
      notify("Experience berhasil dihapus!", "success");
      setShowDeleteModal(false);
      setExpIdToDelete(null);
      fetchExperiences();
    } catch {
      notify("Terjadi kesalahan saat menghapus experience!", "error");
    }
  };

  const filteredExperiences = experiences.filter((exp) => {
    const q = experienceSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      exp.title?.toLowerCase().includes(q) ||
      exp.company?.toLowerCase().includes(q) ||
      exp.description?.toLowerCase().includes(q)
    );
  });

  const experienceTotalPages = Math.max(
    1,
    Math.ceil(filteredExperiences.length / ADMIN_PAGE_SIZE)
  );
  const paginatedExperiences = filteredExperiences.slice(
    (experiencePage - 1) * ADMIN_PAGE_SIZE,
    experiencePage * ADMIN_PAGE_SIZE
  );

  useEffect(() => {
    if (experiencePage > experienceTotalPages) {
      setExperiencePage(experienceTotalPages);
    }
  }, [experiencePage, experienceTotalPages]);

  return (
    <section>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div>
            <h2 className="font-bold text-slate-900 text-base sm:text-lg">
              Daftar Experience
            </h2>
            <p className="text-xs text-slate-500">
              Total {experiences.length} riwayat pengalaman tersimpan
            </p>
          </div>
          <button
            type="button"
            className="min-h-[40px] rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 text-sm font-semibold transition-colors"
            onClick={() => {
              setShowExpForm(true);
              setExpFormMode("add");
              setEditExpId(null);
              setExpForm({});
              setExpImageFile(null);
            }}
          >
            + Tambah Experience
          </button>
        </div>

        <div className="mb-5 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <SearchBar
            value={experienceSearch}
            onChange={(v) => {
              setExperienceSearch(v);
              setExperiencePage(1);
            }}
            placeholder="Cari berdasarkan title, company, atau deskripsi..."
          />
          {experienceSearch && (
            <p className="text-xs text-slate-500 italic">
              Tombol urutan (▲▼) dinonaktifkan sementara saat pencarian aktif.
            </p>
          )}
        </div>

        {expLoading ? (
          <div className="py-10 text-center text-sm font-medium text-slate-500">
            Memuat daftar experience...
          </div>
        ) : filteredExperiences.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            {experienceSearch
              ? "Tidak ada experience yang cocok dengan pencarian."
              : "Belum ada experience."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4 min-w-[150px]">Role & Company</th>
                  <th className="py-3 px-4 min-w-[180px]">Description</th>
                  <th className="py-3 px-3 text-center w-24">Period</th>
                  <th className="py-3 px-3 text-center w-20">Link</th>
                  <th className="py-3 px-3 text-center w-28">Logo</th>
                  <th className="py-3 px-3 text-center w-36">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedExperiences.map((exp) => {
                  const trueIndex = experiences.findIndex(
                    (e) => e.id === exp.id
                  );
                  const isFirst = trueIndex <= 0;
                  const isLast = trueIndex === experiences.length - 1;
                  const reorderDisabled = experienceSearch.trim() !== "";

                  return (
                    <tr
                      key={exp.id}
                      className="bg-white hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 align-middle">
                        <div className="font-semibold text-slate-900">
                          {exp.title}
                        </div>
                        <div className="text-xs text-cyan-700 font-medium mt-0.5">
                          {exp.company || "-"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 align-middle">
                        <p className="line-clamp-2 max-w-[240px]" title={exp.description}>
                          {exp.description}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-center align-middle text-xs font-mono text-slate-600 whitespace-nowrap">
                        <div>{exp.date_start}</div>
                        <div className="text-slate-400">
                          {exp.date_end || "Present"}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center align-middle">
                        {exp.link && (
                          <a
                            href={exp.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-cyan-700 hover:text-cyan-800 underline"
                          >
                            Visit ↗
                          </a>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center align-middle">
                        {exp.image && (
                          <div className="mx-auto inline-flex h-10 w-20 max-w-[88px] items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5">
                            {/* eslint-disable-next-line @next/next/no-img-element -- Admin preview supports arbitrary external image URLs outside next.config.ts remotePatterns */}
                            <img
                              src={exp.image}
                              alt={exp.company || "Experience logo"}
                              className="h-full w-full object-contain"
                            />
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center align-middle">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 px-2 py-1.5 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            disabled={isFirst || reorderDisabled}
                            onClick={() => handleReorder(trueIndex, -1)}
                            title={
                              reorderDisabled
                                ? "Hapus pencarian untuk mengubah urutan"
                                : "Naik"
                            }
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 px-2 py-1.5 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            disabled={isLast || reorderDisabled}
                            onClick={() => handleReorder(trueIndex, 1)}
                            title={
                              reorderDisabled
                                ? "Hapus pencarian untuk mengubah urutan"
                                : "Turun"
                            }
                          >
                            ▼
                          </button>
                          <button
                            type="button"
                            className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 p-1.5 transition-colors"
                            onClick={() => {
                              setShowExpForm(true);
                              setExpFormMode("edit");
                              setExpForm({
                                title: exp.title,
                                company: exp.company,
                                description: exp.description,
                                date_start: exp.date_start,
                                date_end: exp.date_end,
                                link: exp.link,
                                image: exp.image,
                                order: exp.order,
                              });
                              setEditExpId(exp.id);
                              setExpImageFile(null);
                            }}
                            title="Edit"
                            aria-label="Edit experience"
                          >
                            <MdEdit size={15} />
                          </button>
                          <button
                            type="button"
                            className="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 p-1.5 transition-colors"
                            onClick={() => {
                              setShowDeleteModal(true);
                              setExpIdToDelete(exp.id);
                            }}
                            title="Hapus"
                            aria-label="Hapus experience"
                          >
                            <MdDelete size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={experiencePage}
          totalItems={filteredExperiences.length}
          pageSize={ADMIN_PAGE_SIZE}
          onPageChange={setExperiencePage}
        />

        {showExpForm && (
          <ModalForm
            title={
              expFormMode === "add" ? "Tambah Experience" : "Edit Experience"
            }
            onClose={resetForm}
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLS}>Title / Role</label>
                  <input
                    type="text"
                    name="title"
                    placeholder="e.g. Software Developer Intern"
                    value={expForm.title || ""}
                    onChange={handleFieldChange}
                    required
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Company / Institution</label>
                  <input
                    type="text"
                    name="company"
                    placeholder="e.g. Management & Science University"
                    value={expForm.company || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>Description</label>
                <textarea
                  name="description"
                  rows={3}
                  placeholder="Ringkasan kontribusi dan pencapaian..."
                  value={expForm.description || ""}
                  onChange={handleFieldChange}
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLS}>Date Start</label>
                  <input
                    type="month"
                    name="date_start"
                    value={expForm.date_start || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Date End (Opsional)</label>
                  <input
                    type="month"
                    name="date_end"
                    value={expForm.date_end || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>Reference Link (Opsional)</label>
                <input
                  type="url"
                  name="link"
                  placeholder="https://..."
                  value={expForm.link || ""}
                  onChange={handleFieldChange}
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Company / Institution Logo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setExpImageFile(e.target.files[0]);
                    }
                  }}
                  className={FILE_CLS}
                />
                <ImageUploadPreview
                  file={expImageFile}
                  currentUrl={expForm.image}
                  alt="Experience logo preview"
                  fit="contain"
                  onClearFile={() => setExpImageFile(null)}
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
                    : expFormMode === "edit"
                      ? "Update Experience"
                      : "Add Experience"}
                </button>
              </div>
            </form>
          </ModalForm>
        )}

        <ConfirmDeleteModal
          isOpen={showDeleteModal}
          message="Yakin ingin menghapus experience ini?"
          onConfirm={confirmDelete}
          onCancel={() => {
            setShowDeleteModal(false);
            setExpIdToDelete(null);
          }}
        />
      </div>
    </section>
  );
}
