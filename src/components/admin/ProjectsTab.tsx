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
  PROJECT_CATEGORIES,
  normalizeTechStack,
  uploadAdminFile,
  type NotifyFn,
  type Project,
} from "@/types/portfolio";

interface ProjectsTabProps {
  notify: NotifyFn;
}

export default function ProjectsTab({ notify }: ProjectsTabProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectForm, setProjectForm] = useState<Partial<Project>>({});
  const [techStackInput, setTechStackInput] = useState("");
  const [editProjectId, setEditProjectId] = useState<number | null>(null);
  const [projectLoading, setProjectLoading] = useState(false);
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
    setShowProjectForm(false);
    setEditProjectId(null);
    setProjectForm({});
    setTechStackInput("");
    setProjectImageFile(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const trimmedRepo = typeof projectForm.repo_url === "string" ? projectForm.repo_url.trim() : "";
    const trimmedLink = typeof projectForm.link === "string" ? projectForm.link.trim() : "";

    if (trimmedLink && !isSafeHttpUrl(trimmedLink)) {
      notify("Project Link harus berupa URL http(s) yang valid.", "error");
      return;
    }
    if (trimmedRepo && !isSafeHttpUrl(trimmedRepo)) {
      notify("Repository URL harus berupa URL http(s) yang valid.", "error");
      return;
    }

    let imageUrl = projectForm.image || "";

    if (projectImageFile) {
      try {
        imageUrl = await uploadAdminFile(projectImageFile, "project-images");
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Gagal mengupload gambar project!",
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

    try {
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
      resetForm();
      fetchProjects();
    } catch {
      notify("Terjadi kesalahan saat menyimpan project!", "error");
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
      notify("Project berhasil dihapus!", "error");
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
      <div className="bg-white rounded-2xl shadow-xl p-6 border border-blue-200">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <h3 className="font-bold text-blue-800 text-lg">Daftar Project</h3>
          <button
            type="button"
            className="bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg font-bold flex items-center gap-2"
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

        <div className="mb-4">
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
          <div className="py-8 text-center text-blue-700 font-semibold">Loading...</div>
        ) : filteredProjects.length === 0 ? (
          <div className="py-8 text-center text-gray-400 font-semibold">
            {projectSearch
              ? "Tidak ada project yang cocok dengan pencarian."
              : "Belum ada project."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-base border border-blue-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-blue-200 text-blue-900 font-bold">
                  <th className="p-3 px-6 text-left min-w-[210px]">Title</th>
                  <th className="p-3 px-6 text-left min-w-[200px]">Description</th>
                  <th className="p-3 px-4 text-center w-32">Link</th>
                  <th className="p-3 px-4 text-center w-28">Image</th>
                  <th className="p-3 px-4 text-center w-36">Action</th>
                </tr>
              </thead>
              <tbody>
                {paginatedProjects.map((p, i) => (
                  <tr
                    key={p.id}
                    className={
                      (i % 2 === 0 ? "bg-white" : "bg-blue-50") +
                      " border-b border-blue-200 hover:bg-blue-100 transition"
                    }
                  >
                    <td className="p-3 px-6 font-semibold text-blue-900 align-middle">
                      <div>{p.title}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {p.category && (
                          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                            {p.category}
                          </span>
                        )}
                        {p.is_private && (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                            Private
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 px-6 text-gray-700 align-middle">
                      <p className="line-clamp-2">{p.description}</p>
                      {normalizeTechStack(p.tech_stack).length > 0 && (
                        <p className="mt-1 text-xs text-gray-500">
                          {normalizeTechStack(p.tech_stack).join(" · ")}
                        </p>
                      )}
                    </td>
                    <td className="p-3 px-4 text-center align-middle">
                      <div className="flex flex-col items-center gap-1 text-sm">
                        {p.link && (
                          <a
                            href={p.link}
                            className="text-cyan-700 underline"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Live
                          </a>
                        )}
                        {p.repo_url && !p.is_private && (
                          <a
                            href={p.repo_url}
                            className="text-blue-700 underline"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Repo
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="p-3 px-4 text-center align-middle">
                      {p.image && (
                        // eslint-disable-next-line @next/next/no-img-element -- Admin preview supports arbitrary external image URLs outside next.config.ts remotePatterns
                        <img
                          src={p.image}
                          alt="Project"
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
                            setTechStackInput(normalizeTechStack(p.tech_stack).join(", "));
                            setEditProjectId(p.id);
                            setProjectImageFile(null);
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
                            setProjectIdToDelete(p.id);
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
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label className="text-blue-900 font-bold mb-1 block">Title</label>
                <input
                  type="text"
                  name="title"
                  placeholder="Title"
                  value={projectForm.title || ""}
                  onChange={handleFieldChange}
                  required
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-blue-900 font-bold mb-1 block">
                    Category (Opsional)
                  </label>
                  <input
                    type="text"
                    name="category"
                    list="project-category-suggestions"
                    placeholder="e.g. AI / ML, Full-Stack Web"
                    value={projectForm.category || ""}
                    onChange={handleFieldChange}
                    className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                  />
                  <datalist id="project-category-suggestions">
                    {PROJECT_CATEGORIES.map((category) => (
                      <option key={category} value={category} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="text-blue-900 font-bold mb-1 block">
                    Role (Opsional)
                  </label>
                  <input
                    type="text"
                    name="role"
                    placeholder="e.g. Full-Stack & ML Engineer"
                    value={projectForm.role || ""}
                    onChange={handleFieldChange}
                    className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                  />
                </div>
              </div>

              <div>
                <label className="text-blue-900 font-bold mb-1 block">
                  Tech Stack (Pisah koma, maks 12)
                </label>
                <input
                  type="text"
                  name="tech_stack_input"
                  placeholder="Next.js, FastAPI, Supabase, PyTorch"
                  value={techStackInput}
                  onChange={(e) => setTechStackInput(e.target.value)}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>

              <div>
                <label className="text-blue-900 font-bold mb-1 block">Description</label>
                <textarea
                  name="description"
                  rows={3}
                  placeholder="Ringkasan project dan masalah yang diselesaikan"
                  value={projectForm.description || ""}
                  onChange={handleFieldChange}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>

              <div>
                <label className="text-blue-900 font-bold mb-1 block">
                  Impact / Highlights (Opsional)
                </label>
                <textarea
                  name="impact"
                  rows={2}
                  placeholder="e.g. Cut inference latency by 40% and automated pipeline..."
                  value={projectForm.impact || ""}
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
                      setProjectImageFile(e.target.files[0]);
                    }
                  }}
                  className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-blue-900 font-bold mb-1 block">
                    Live / Project Link
                  </label>
                  <input
                    type="url"
                    name="link"
                    placeholder="https://..."
                    value={projectForm.link || ""}
                    onChange={handleFieldChange}
                    className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                  />
                </div>

                <div>
                  <label className="text-blue-900 font-bold mb-1 block">
                    Repository URL (Opsional)
                  </label>
                  <input
                    type="url"
                    name="repo_url"
                    placeholder="https://github.com/..."
                    value={projectForm.repo_url || ""}
                    onChange={handleFieldChange}
                    className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-blue-900 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  name="is_private"
                  checked={Boolean(projectForm.is_private)}
                  onChange={handleFieldChange}
                  className="h-4 w-4 rounded border-gray-400 text-blue-600 focus:ring-blue-500"
                />
                <span>Private / Internal Project (sembunyikan link repository)</span>
              </label>

              <div className="flex gap-2 mt-2">
                <button
                  type="submit"
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold text-lg shadow"
                >
                  {projectFormMode === "edit" ? "Update" : "Add"} Project
                </button>
                <button
                  type="button"
                  className="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg font-bold text-lg shadow"
                  onClick={resetForm}
                >
                  Cancel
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
