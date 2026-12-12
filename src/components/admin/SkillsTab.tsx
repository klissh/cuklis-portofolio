"use client";

import { useCallback, useEffect, useState } from "react";
import { MdDelete, MdEdit } from "react-icons/md";
import ModalForm from "@/components/ModalForm";
import SearchBar from "@/components/admin/SearchBar";
import Pagination from "@/components/admin/Pagination";
import ConfirmDeleteModal from "@/components/admin/ConfirmDeleteModal";
import { isSafeSkillLogoUrl } from "@/utils/urlValidation";
import {
  ADMIN_PAGE_SIZE,
  SKILL_CATEGORIES,
  type NotifyFn,
  type Section,
  type Skill,
} from "@/types/portfolio";

interface SkillsTabProps {
  notify: NotifyFn;
}

const EMPTY_SKILL_FORM: Skill = { name: "", logo: "", category: "" };
const INPUT_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
const LABEL_CLS = "block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5";

export default function SkillsTab({ notify }: SkillsTabProps) {
  const [sections, setSections] = useState<Section[]>([]);
  const [sectionLoading, setSectionLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [skillsList, setSkillsList] = useState<Skill[]>([]);
  const [skillForm, setSkillForm] = useState<Skill>(EMPTY_SKILL_FORM);
  const [editSkillId, setEditSkillId] = useState<number | null>(null);
  const [showSkillForm, setShowSkillForm] = useState(false);
  const [skillSearch, setSkillSearch] = useState("");
  const [skillPage, setSkillPage] = useState(1);
  const [skillIndexToDelete, setSkillIndexToDelete] = useState<number | null>(null);

  const fetchSections = useCallback(async () => {
    setSectionLoading(true);
    try {
      const res = await fetch("/api/sections");
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data)) {
        notify("Gagal memuat sections!", "error");
        setSections([]);
      } else {
        setSections(data);
      }
    } catch {
      notify("Terjadi kesalahan jaringan saat memuat sections!", "error");
      setSections([]);
    } finally {
      setSectionLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchSections();
  }, [fetchSections]);

  const createSection = sections.find((s) => s.type === "create");

  useEffect(() => {
    if (!createSection?.skills) {
      setSkillsList([]);
      return;
    }

    try {
      const parsed: unknown = JSON.parse(createSection.skills);
      if (Array.isArray(parsed)) {
        const normalized: Skill[] = parsed.map((skill) => {
          if (typeof skill === "string") {
            return { name: skill, logo: "", category: "" };
          }
          const s = skill as Partial<Skill>;
          return {
            name: s.name || "",
            logo: s.logo || "",
            category:
              typeof s.category === "string" && s.category.trim()
                ? s.category.trim()
                : "",
          };
        });
        setSkillsList(normalized);
      } else {
        setSkillsList([]);
      }
    } catch {
      setSkillsList([]);
    }
  }, [createSection]);

  const handleSkillForm = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setSkillForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const resetForm = () => {
    if (isSubmitting) return;
    setShowSkillForm(false);
    setEditSkillId(null);
    setSkillForm(EMPTY_SKILL_FORM);
  };

  const handleSkillSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = skillForm.name.trim();
    const trimmedLogo = skillForm.logo.trim();
    const trimmedCategory = skillForm.category?.trim() || "";

    if (!trimmedName) {
      notify("Nama skill wajib diisi!", "error");
      return;
    }

    if (!isSafeSkillLogoUrl(trimmedLogo)) {
      notify(
        "Logo URL harus berupa URL http(s) yang valid atau path lokal /techstack/...",
        "error"
      );
      return;
    }

    const sanitizedSkill: Skill = {
      name: trimmedName,
      logo: trimmedLogo,
      ...(trimmedCategory ? { category: trimmedCategory } : {}),
    };

    setIsSubmitting(true);
    try {
      const updatedSkills = [...skillsList];
      if (editSkillId !== null) {
        updatedSkills[editSkillId] = sanitizedSkill;
      } else {
        updatedSkills.push(sanitizedSkill);
      }

      const skillsJson = JSON.stringify(updatedSkills);

      if (createSection?.id) {
        const res = await fetch(`/api/sections/${createSection.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: createSection.type,
            skills: skillsJson,
          }),
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          notify(
            errData?.error || `Gagal menyimpan skill! Status: ${res.status}`,
            "error"
          );
          return;
        }
      } else {
        const res = await fetch("/api/sections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "create",
            skills: skillsJson,
          }),
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          notify(
            errData?.error || `Gagal menyimpan skill! Status: ${res.status}`,
            "error"
          );
          return;
        }
      }

      notify("Skill berhasil disimpan!", "success");
      setShowSkillForm(false);
      setEditSkillId(null);
      setSkillForm(EMPTY_SKILL_FORM);
      fetchSections();
    } catch {
      notify("Terjadi error saat menyimpan skill!", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeleteSkill = async () => {
    if (skillIndexToDelete === null || !createSection?.id) return;

    const updatedSkills = skillsList.filter((_, i) => i !== skillIndexToDelete);
    const skillsJson = JSON.stringify(updatedSkills);

    try {
      const res = await fetch(`/api/sections/${createSection.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: createSection.type,
          skills: skillsJson,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        notify(errData?.error || "Gagal menghapus skill!", "error");
        return;
      }

      notify("Skill berhasil dihapus!", "success");
      setSkillIndexToDelete(null);
      fetchSections();
    } catch {
      notify("Terjadi kesalahan saat menghapus skill!", "error");
    }
  };

  const filteredSkillEntries = skillsList
    .map((skill, originalIndex) => ({ skill, originalIndex }))
    .filter(({ skill }) => {
      const q = skillSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        skill.name?.toLowerCase().includes(q) ||
        skill.category?.toLowerCase().includes(q)
      );
    });

  const skillTotalPages = Math.max(
    1,
    Math.ceil(filteredSkillEntries.length / ADMIN_PAGE_SIZE)
  );
  const paginatedSkillEntries = filteredSkillEntries.slice(
    (skillPage - 1) * ADMIN_PAGE_SIZE,
    skillPage * ADMIN_PAGE_SIZE
  );

  useEffect(() => {
    if (skillPage > skillTotalPages) {
      setSkillPage(skillTotalPages);
    }
  }, [skillPage, skillTotalPages]);

  const previewLogoUrl = isSafeSkillLogoUrl(skillForm.logo.trim())
    ? skillForm.logo.trim()
    : "";

  return (
    <section>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div>
            <h2 className="font-bold text-slate-900 text-base sm:text-lg">
              Skill & Tech Stack
            </h2>
            <p className="text-xs text-slate-500">
              Total {skillsList.length} tools tersimpan
            </p>
          </div>
          <button
            type="button"
            className="min-h-[40px] rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 text-sm font-semibold transition-colors"
            onClick={() => {
              setShowSkillForm(true);
              setSkillForm(EMPTY_SKILL_FORM);
              setEditSkillId(null);
            }}
          >
            + Tambah Skill
          </button>
        </div>

        <div className="mb-5">
          <SearchBar
            value={skillSearch}
            onChange={(v) => {
              setSkillSearch(v);
              setSkillPage(1);
            }}
            placeholder="Cari nama atau kategori skill..."
          />
        </div>

        {sectionLoading ? (
          <div className="py-10 text-center text-sm font-medium text-slate-500">
            Memuat daftar skill...
          </div>
        ) : filteredSkillEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
            {skillSearch
              ? "Tidak ada skill yang cocok dengan pencarian."
              : "Belum ada skill yang ditambahkan."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4">Nama Skill</th>
                  <th className="py-3 px-4">Logo URL</th>
                  <th className="py-3 px-4 text-center w-36">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedSkillEntries.map(({ skill, originalIndex }) => (
                  <tr
                    key={originalIndex}
                    className="bg-white hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-slate-900 align-middle">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{skill.name}</span>
                        {skill.category && (
                          <span className="rounded-full bg-cyan-50 border border-cyan-200 px-2 py-0.5 text-[11px] font-medium text-cyan-800">
                            {skill.category}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 align-middle">
                      <div className="flex items-center gap-2.5">
                        {skill.logo && (
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-900 p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element -- Admin skill icon preview supports arbitrary external icon URLs outside next.config.ts remotePatterns */}
                            <img
                              src={skill.logo}
                              alt={skill.name}
                              className="h-full w-full object-contain"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          </span>
                        )}
                        <span className="text-xs font-mono text-slate-500 truncate max-w-xs">
                          {skill.logo}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center align-middle">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 px-2.5 py-1.5 text-xs font-semibold transition-colors"
                          onClick={() => {
                            setShowSkillForm(true);
                            setSkillForm({
                              name: skill.name || "",
                              logo: skill.logo || "",
                              category: skill.category || "",
                            });
                            setEditSkillId(originalIndex);
                          }}
                          title="Edit"
                        >
                          <MdEdit size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1.5 text-xs font-semibold transition-colors"
                          onClick={() => setSkillIndexToDelete(originalIndex)}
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
          currentPage={skillPage}
          totalItems={filteredSkillEntries.length}
          pageSize={ADMIN_PAGE_SIZE}
          onPageChange={setSkillPage}
        />
      </div>

      {showSkillForm && (
        <ModalForm
          title={editSkillId !== null ? "Edit Skill" : "Tambah Skill"}
          onClose={resetForm}
        >
          <form onSubmit={handleSkillSubmit} className="space-y-4">
            <div>
              <label className={LABEL_CLS}>Nama Skill</label>
              <input
                type="text"
                name="name"
                placeholder="Contoh: Next.js, Python, FastAPI, Docker..."
                value={skillForm.name || ""}
                onChange={handleSkillForm}
                className={INPUT_CLS}
                required
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Kategori (Opsional)</label>
              <select
                name="category"
                value={skillForm.category || ""}
                onChange={handleSkillForm}
                className={INPUT_CLS}
              >
                <option value="">— Tanpa Kategori —</option>
                {SKILL_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLS}>Logo URL</label>
              <input
                type="text"
                name="logo"
                placeholder="https://... atau /techstack/react.svg"
                value={skillForm.logo || ""}
                onChange={handleSkillForm}
                className={INPUT_CLS}
                required
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Masukkan URL http(s) lengkap atau path lokal 
                <code className="font-mono text-slate-700">/techstack/nama.svg</code>.
              </p>

              {previewLogoUrl && (
                <div className="mt-2.5 inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-xs text-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Live preview of user-entered external/local SVG icon */}
                  <img
                    src={previewLogoUrl}
                    alt={skillForm.name || "Icon preview"}
                    className="h-5 w-5 object-contain"
                  />
                  <span className="font-medium">Preview ikon di dark pill</span>
                </div>
              )}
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
                  : editSkillId !== null
                    ? "Update Skill"
                    : "Tambah Skill"}
              </button>
            </div>
          </form>
        </ModalForm>
      )}

      <ConfirmDeleteModal
        isOpen={skillIndexToDelete !== null}
        message="Yakin ingin menghapus skill ini?"
        onConfirm={confirmDeleteSkill}
        onCancel={() => setSkillIndexToDelete(null)}
      />
    </section>
  );
}
