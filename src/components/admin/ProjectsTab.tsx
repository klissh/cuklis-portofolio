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
  PROJECT_CATEGORIES,
  normalizeTechStack,
  uploadAdminFile,
  type NotifyFn,
  type Project,
} from "@/types/portfolio";

interface ProjectsTabProps {
  notify: NotifyFn;
}

const INPUT_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
const LABEL_CLS = "block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5";
const FILE_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";

export default function ProjectsTab({ notify }: ProjectsTabProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectForm, setProjectForm] = useState<Partial<Project>>({});
  const [techStackInput, setTechStackInput] = useState("");
  const [editProjectId, setEditProjectId] = useState<number | null>(null);
  const [projectLoading, setProjectLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const [projectPage, setProjectPage] = useState(1);
  const [projectImageFile, setProjectImageFile] = useState<File | null>(null);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [projectFormMode, setProjectFormMode] = useState<"add" | "edit">("add");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [projectIdToDelete, setProjectIdToDelete] = useState<number | null>(null);

  const fetchProjects = useCallback(async () => {
    setProjectLoading(true);
    try {
      const res = await fetch("/api/projects");
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data)) {
        notify("Gagal memuat daftar project!", "error");
        setProjects([]);
      } else {
        setProjects(data);
      }
    } catch {
      notify("Terjadi kesalahan jaringan saat memuat project!", "error");
      setProjects([]);
    } finally {
      setProjectLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleFieldChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const target = e.target;
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      setProjectForm((prev) => ({ ...prev, [target.name]: target.checked }));
      return;
    }
    setProjectForm((prev) => ({ ...prev, [target.name]: target.value }));
  };

  const resetForm = () => {
    if (isSubmitting) return;
    setShowProjectForm(false);
    setEditProjectId(null);
    setProjectForm({});
    setTechStackInput("");
    setProjectImageFile(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedRepo =
      typeof projectForm.repo_url === "string" ? projectForm.repo_url.trim() : "";
    const trimmedLink =
      typeof projectForm.link === "string" ? projectForm.link.trim() : "";

    if (trimmedLink && !isSafeHttpUrl(trimmedLink)) {
      notify("Project Link harus berupa URL http(s) yang valid.", "error");
      return;
    }
    if (trimmedRepo && !isSafeHttpUrl(trimmedRepo)) {
      notify("Repository URL harus berupa URL http(s) yang valid.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      let imageUrl = projectForm.image || "";

      if (projectImageFile) {
        try {
          imageUrl = await uploadAdminFile(projectImageFile, "project-images");
        } catch (err) {
          notify(
            err instanceof Error
              ? err.message
              : "Gagal mengupload gambar project!",
            "error"
          );
          return;
        }
      }

      const payload = {
        ...projectForm,
        image: imageUrl,
        link: trimmedLink,
        repo_url: trimmedRepo,
        tech_stack: normalizeTechStack(techStackInput, 12),
        is_private: Boolean(projectForm.is_private),
      };

      const isEdit = projectFormMode === "edit" && editProjectId !== null;
      const res = await fetch(
        isEdit ? `/api/projects/${editProjectId}` : "/api/projects",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        notify(errData?.error || "Gagal menyimpan project!", "error");
        return;
      }

      notify(
        isEdit ? "Berhasil mengedit project!" : "Berhasil menambah project!",
        "success"
      );
      setShowProjectForm(false);
      setEditProjectId(null);
      setProjectForm({});
      setTechStackInput("");
      setProjectImageFile(null);
      fetchProjects();
    } catch {
      notify("Terjadi kesalahan saat menyimpan project!", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (projectIdToDelete === null) return;
    try {
      const res = await fetch(`/api/projects/${projectIdToDelete}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        notify(errData?.error || "Gagal menghapus project!", "error");
        return;
      }
      notify("Project berhasil dihapus!", "success");
      setShowDeleteModal(false);
      setProjectIdToDelete(null);
      fetchProjects();
    } catch {
      notify("Terjadi kesalahan saat menghapus project!", "error");
    }
  };

  const filteredProjects = projects.filter((p) => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return true;
    const stackMatch = normalizeTechStack(p.tech_stack).some((tech) =>
      tech.toLowerCase().includes(q)
    );
    return (
      p.title?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q) ||
      p.category?.toLowerCase().includes(q) ||
      p.role?.toLowerCase().includes(q) ||
      stackMatch
    );
  });

  const projectTotalPages = Math.max(
    1,
    Math.ceil(filteredProjects.length / ADMIN_PAGE_SIZE)
  );
  const paginatedProjects = filteredProjects.slice(
    (projectPage - 1) * ADMIN_PAGE_SIZE,
    projectPage * ADMIN_PAGE_SIZE
  );

  useEffect(() => {
    if (projectPage > projectTotalPages) {
      setProjectPage(projectTotalPages);
    }
  }, [projectPage, projectTotalPages]);

  return (
    <section>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div>
            <h2 className="font-bold text-slate-900 text-base sm:text-lg">
              Daftar Project
            </h2>
            <p className="text-xs text-slate-500">
              Total {projects.length} project tersimpan
            </p>
          </div>
          <button
            type="button"
            className="min-h-[40px] rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 text-sm font-semibold transition-colors"
            onClick={() => {
              setShowProjectForm(true);
              setProjectFormMode("add");
              setEditProjectId(null);
              setProjectForm({});
              setTechStackInput("");
              setProjectImageFile(null);
            }}
          >
            + Tambah Project
          </button>
        </div>

        <div className="mb-5">
          <SearchBar
            value={projectSearch}
            onChange={(v) => {
              setProjectSearch(v);
              setProjectPage(1);
            }}
            placeholder="Cari judul, kategori, role, atau tech stack..."
          />
        </div>

        {projectLoading ? (
          <div className="py-10 text-center text-sm font-medium text-slate-500">
            Memuat daftar project...
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            {projectSearch
              ? "Tidak ada project yang cocok dengan pencarian."
              : "Belum ada project. Klik + Tambah Project untuk memulai."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4 min-w-[200px]">Title</th>
                  <th className="py-3 px-4 min-w-[220px]">Description</th>
                  <th className="py-3 px-4 text-center w-28">Link</th>
                  <th className="py-3 px-4 text-center w-24">Image</th>
                  <th className="py-3 px-4 text-center w-36">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedProjects.map((p) => (
                  <tr
                    key={p.id}
                    className="bg-white hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-slate-900 align-middle">
                      <div>{p.title}</div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {p.category && (
                          <span className="rounded-full bg-cyan-50 border border-cyan-200 px-2 py-0.5 text-[11px] font-medium text-cyan-800">
                            {p.category}
                          </span>
                        )}
                        {p.is_private && (
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            Private
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 align-middle">
                      <p className="line-clamp-2">{p.description}</p>
                      {normalizeTechStack(p.tech_stack).length > 0 && (
                        <p className="mt-1 text-xs font-mono text-slate-500">
                          {normalizeTechStack(p.tech_stack).join(" · ")}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center align-middle">
                      <div className="flex flex-col items-center gap-1 text-xs font-semibold">
                        {p.link && (
                          <a
                            href={p.link}
                            className="text-cyan-700 hover:text-cyan-800 underline"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Live ↗
                          </a>
                        )}
                        {p.repo_url && !p.is_private && (
                          <a
                            href={p.repo_url}
                            className="text-slate-700 hover:text-slate-900 underline"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Repo ↗
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center align-middle">
                      {p.image && (
                        // eslint-disable-next-line @next/next/no-img-element -- Admin preview supports arbitrary external image URLs outside next.config.ts remotePatterns
                        <img
                          src={p.image}
                          alt={p.title || "Project"}
                          className="w-14 h-10 object-contain object-center bg-slate-950/90 p-1 rounded-lg border border-slate-200 mx-auto"
                        />
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center align-middle">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 text-xs font-semibold transition-colors"
                          onClick={() => {
                            setShowProjectForm(true);
                            setProjectFormMode("edit");
                            setProjectForm({
                              title: p.title,
                              description: p.description,
                              image: p.image,
                              link: p.link,
                              category: p.category || "",
                              repo_url: p.repo_url || "",
                              role: p.role || "",
                              impact: p.impact || "",
                              is_private: Boolean(p.is_private),
                            });
                            setTechStackInput(
                              normalizeTechStack(p.tech_stack).join(", ")
                            );
                            setEditProjectId(p.id);
                            setProjectImageFile(null);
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
                            setProjectIdToDelete(p.id);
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
          currentPage={projectPage}
          totalItems={filteredProjects.length}
          pageSize={ADMIN_PAGE_SIZE}
          onPageChange={setProjectPage}
        />

        {showProjectForm && (
          <ModalForm
            title={projectFormMode === "add" ? "Tambah Project" : "Edit Project"}
            onClose={resetForm}
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className={LABEL_CLS}>Title</label>
                <input
                  type="text"
                  name="title"
                  placeholder="Project title"
                  value={projectForm.title || ""}
                  onChange={handleFieldChange}
                  required
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLS}>Category (Opsional)</label>
                  <input
                    type="text"
                    name="category"
                    list="project-category-suggestions"
                    placeholder="e.g. AI / ML, Full-Stack Web"
                    value={projectForm.category || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                  <datalist id="project-category-suggestions">
                    {PROJECT_CATEGORIES.map((category) => (
                      <option key={category} value={category} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className={LABEL_CLS}>Role (Opsional)</label>
                  <input
                    type="text"
                    name="role"
                    placeholder="e.g. Full-Stack & ML Engineer"
                    value={projectForm.role || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>
                  Tech Stack (Pisah koma, maks 12)
                </label>
                <input
                  type="text"
                  name="tech_stack_input"
                  placeholder="Next.js, FastAPI, Supabase, PyTorch"
                  value={techStackInput}
                  onChange={(e) => setTechStackInput(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Description</label>
                <textarea
                  name="description"
                  rows={3}
                  placeholder="Ringkasan project dan masalah yang diselesaikan"
                  value={projectForm.description || ""}
                  onChange={handleFieldChange}
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>
                  Impact / Highlights (Opsional)
                </label>
                <textarea
                  name="impact"
                  rows={2}
                  placeholder="e.g. Cut inference latency by 40% and automated pipeline..."
                  value={projectForm.impact || ""}
                  onChange={handleFieldChange}
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className={LABEL_CLS}>Cover Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setProjectImageFile(e.target.files[0]);
                    }
                  }}
                  className={FILE_CLS}
                />
                <ImageUploadPreview
                  file={projectImageFile}
                  currentUrl={projectForm.image}
                  alt="Project cover preview"
                  fit="contain"
                  stage="dark"
                  onClearFile={() => setProjectImageFile(null)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLS}>Live / Project Link</label>
                  <input
                    type="url"
                    name="link"
                    placeholder="https://..."
                    value={projectForm.link || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLS}>Repository URL (Opsional)</label>
                  <input
                    type="url"
                    name="repo_url"
                    placeholder="https://github.com/..."
                    value={projectForm.repo_url || ""}
                    onChange={handleFieldChange}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  name="is_private"
                  checked={Boolean(projectForm.is_private)}
                  onChange={handleFieldChange}
                  className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                />
                <span>
                  Private / Internal Project (sembunyikan link repository)
                </span>
              </label>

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
                    : projectFormMode === "edit"
                      ? "Update Project"
                      : "Add Project"}
                </button>
              </div>
            </form>
          </ModalForm>
        )}

        <ConfirmDeleteModal
          isOpen={showDeleteModal}
          message="Yakin ingin menghapus project ini?"
          onConfirm={confirmDelete}
          onCancel={() => {
            setShowDeleteModal(false);
            setProjectIdToDelete(null);
          }}
        />
      </div>
    </section>
  );
}
