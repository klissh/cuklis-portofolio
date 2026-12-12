"use client";

import { useCallback, useEffect, useState } from "react";
import { MdDelete, MdEdit } from "react-icons/md";
import ModalForm from "@/components/ModalForm";
import SearchBar from "@/components/admin/SearchBar";
import Pagination from "@/components/admin/Pagination";
import ConfirmDeleteModal from "@/components/admin/ConfirmDeleteModal";
import {
  ADMIN_PAGE_SIZE,
  uploadAdminFile,
  type Experience,
  type NotifyFn,
} from "@/types/portfolio";

interface ExperiencesTabProps {
  notify: NotifyFn;
}

export default function ExperiencesTab({ notify }: ExperiencesTabProps) {
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [expForm, setExpForm] = useState<Partial<Experience>>({});
  const [editExpId, setEditExpId] = useState<number | null>(null);
  const [expLoading, setExpLoading] = useState(false);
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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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

    const payload = { ...expForm, image: imageUrl, order };

    try {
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
    }
  };

  const handleReorder = async (trueIndex: number, direction: -1 | 1) => {
    const targetIndex = trueIndex + direction;
    if (targetIndex < 0 || targetIndex >= experiences.length) return;

    const current = experiences[trueIndex];
    const neighbor = experiences[targetIndex];
    const hasNullOrDuplicateOrder =
      experiences.some((item) => item.order === null || item.order === undefined) ||
      new Set(experiences.map((item) => item.order)).size !== experiences.length ||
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
      notify("Experience berhasil dihapus!", "error");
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
      <div className="bg-white rounded-2xl shadow-xl p-6 border border-blue-200">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <h3 className="font-bold text-blue-800 text-lg">Daftar Experience</h3>
          <button
            type="button"
            className="bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg font-bold flex items-center gap-2"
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

        <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-2">
          <SearchBar
            value={experienceSearch}
            onChange={(v) => {
              setExperienceSearch(v);
              setExperiencePage(1);
            }}
            placeholder="Cari berdasarkan title, company, atau deskripsi..."
          />
          {experienceSearch && (
            <p className="text-xs text-gray-500 italic">
              Tombol urutan (▲▼) dinonaktifkan sementara saat pencarian aktif -- hapus
              pencarian untuk mengubah urutan.
            </p>
          )}
        </div>

        {expLoading ? (
          <div className="py-8 text-center text-blue-700 font-semibold">Loading...</div>
        ) : filteredExperiences.length === 0 ? (
          <div className="py-8 text-center text-gray-400 font-semibold">
            {experienceSearch
              ? "Tidak ada experience yang cocok dengan pencarian."
              : "Belum ada experience."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-blue-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-blue-200 text-blue-900 font-bold">
                  <th className="p-2 px-3 text-left min-w-[120px]">Title</th>
                  <th className="p-2 px-3 text-left min-w-[100px]">Company</th>
                  <th className="p-2 px-3 text-left min-w-[150px]">Description</th>
                  <th className="p-2 px-2 text-center w-20">Start</th>
                  <th className="p-2 px-2 text-center w-20">End</th>
                  <th className="p-2 px-2 text-center w-16">Link</th>
                  <th className="p-2 px-2 text-center w-16">Image</th>
                  <th className="p-2 px-2 text-center w-32">Action</th>
                </tr>
              </thead>
              <tbody>
                {paginatedExperiences.map((exp) => {
                  const trueIndex = experiences.findIndex((e) => e.id === exp.id);
                  const isFirst = trueIndex <= 0;
                  const isLast = trueIndex === experiences.length - 1;
                  const reorderDisabled = experienceSearch.trim() !== "";

                  return (
                    <tr
                      key={exp.id}
                      className="border-b border-blue-200 hover:bg-blue-100 transition odd:bg-white even:bg-blue-50"
                    >
                      <td className="p-2 px-3 font-semibold text-blue-900 align-middle text-sm">
                        {exp.title}
                      </td>
                      <td className="p-2 px-3 text-blue-800 align-middle text-sm">
                        {exp.company || "-"}
                      </td>
                      <td className="p-2 px-3 text-gray-700 align-middle text-sm">
                        <div className="max-w-[150px] truncate" title={exp.description}>
                          {exp.description}
                        </div>
                      </td>
                      <td className="p-2 px-2 text-blue-800 font-semibold text-center align-middle text-xs">
                        {exp.date_start}
                      </td>
                      <td className="p-2 px-2 text-blue-800 font-semibold text-center align-middle text-xs">
                        {exp.date_end || "-"}
                      </td>
                      <td className="p-2 px-2 text-center align-middle">
                        {exp.link && (
                          <a
                            href={exp.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 underline text-xs"
                          >
                            Link
                          </a>
                        )}
                      </td>
                      <td className="p-2 px-2 text-center align-middle">
                        {exp.image && (
                          // eslint-disable-next-line @next/next/no-img-element -- Admin preview supports arbitrary external image URLs outside next.config.ts remotePatterns
                          <img
                            src={exp.image}
                            alt="Experience"
                            className="w-8 h-8 object-cover rounded border border-blue-200 mx-auto"
                          />
                        )}
                      </td>
                      <td className="p-2 px-2 text-center align-middle">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            type="button"
                            className="bg-gray-300 hover:bg-gray-400 text-blue-900 px-1 py-1 rounded text-xs disabled:opacity-40 disabled:cursor-not-allowed"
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
                            className="bg-gray-300 hover:bg-gray-400 text-blue-900 px-1 py-1 rounded text-xs disabled:opacity-40 disabled:cursor-not-allowed"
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
                            className="bg-yellow-500 hover:bg-yellow-600 text-white px-2 py-1 rounded text-xs"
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
                          >
                            <MdEdit size={14} />
                          </button>
                          <button
                            type="button"
                            className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded text-xs"
                            onClick={() => {
                              setShowDeleteModal(true);
                              setExpIdToDelete(exp.id);
                            }}
                            title="Delete"
                          >
                            <MdDelete size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination
              currentPage={experiencePage}
              totalItems={filteredExperiences.length}
              pageSize={ADMIN_PAGE_SIZE}
              onPageChange={setExperiencePage}
            />
          </div>
        )}

        {showExpForm && (
          <ModalForm
            title={
              expFormMode === "add" ? "Tambah Experience" : "Edit Experience"
            }
            onClose={() => {
              setShowExpForm(false);
              setEditExpId(null);
              setExpForm({});
              setExpImageFile(null);
            }}
          >
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div>
                <label className="text-blue-900 font-bold mb-1 block">Title</label>
                <input
                  type="text"
                  name="title"
                  placeholder="Title"
                  value={expForm.title || ""}
                  onChange={handleFieldChange}
                  required
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>
              <div>
                <label className="text-blue-900 font-bold mb-1 block">Company</label>
                <input
                  type="text"
                  name="company"
                  placeholder="Company"
                  value={expForm.company || ""}
                  onChange={handleFieldChange}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>
              <div>
                <label className="text-blue-900 font-bold mb-1 block">
                  Description
                </label>
                <textarea
                  name="description"
                  placeholder="Description"
                  value={expForm.description || ""}
                  onChange={handleFieldChange}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>
              <div>
                <label className="text-blue-900 font-bold mb-1 block">
                  Date Start
                </label>
                <input
                  type="month"
                  name="date_start"
                  placeholder="Date Start"
                  value={expForm.date_start || ""}
                  onChange={handleFieldChange}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>
              <div>
                <label className="text-blue-900 font-bold mb-1 block">
                  Date End (optional)
                </label>
                <input
                  type="month"
                  name="date_end"
                  placeholder="Date End"
                  value={expForm.date_end || ""}
                  onChange={handleFieldChange}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>
              <div>
                <label className="text-blue-900 font-bold mb-1 block">Link</label>
                <input
                  type="url"
                  name="link"
                  placeholder="https://..."
                  value={expForm.link || ""}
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
                      setExpImageFile(e.target.files[0]);
                    }
                  }}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  type="submit"
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold text-lg shadow"
                >
                  {expFormMode === "edit" ? "Update" : "Add"} Experience
                </button>
                <button
                  type="button"
                  className="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg font-bold text-lg shadow"
                  onClick={() => {
                    setShowExpForm(false);
                    setEditExpId(null);
                    setExpForm({});
                    setExpImageFile(null);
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
