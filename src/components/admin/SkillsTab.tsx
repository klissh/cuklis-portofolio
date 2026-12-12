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

export default function SkillsTab({ notify }: SkillsTabProps) {
  const [sections, setSections] = useState<Section[]>([]);
  const [sectionLoading, setSectionLoading] = useState(false);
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

  const handleSkillSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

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

  return (
    <section>
      <div className="bg-white rounded-2xl shadow-2xl p-8 mb-10 border border-blue-200">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <h3 className="font-bold text-blue-800 text-lg">Skill dan Tools saya</h3>
          <button
            type="button"
            className="flex items-center bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-semibold text-sm gap-1"
            onClick={() => {
              setShowSkillForm(true);
              setSkillForm(EMPTY_SKILL_FORM);
              setEditSkillId(null);
            }}
          >
            <span>+ Tambah Skill</span>
          </button>
        </div>

        <div className="mb-4">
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
          <div className="py-8 text-center text-blue-700 font-semibold">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-base border border-blue-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-blue-200 text-blue-900 font-bold">
                  <th className="p-3 px-6 text-left">Nama Skill</th>
                  <th className="p-3 px-6 text-left">Logo URL</th>
                  <th className="p-3 px-4 text-center w-36">Action</th>
                </tr>
              </thead>
              <tbody>
                {paginatedSkillEntries.map(({ skill, originalIndex }, i) => (
                  <tr
                    key={originalIndex}
                    className={
                      (i % 2 === 0 ? "bg-white" : "bg-blue-50") +
                      " border-b border-blue-200 hover:bg-blue-100 transition"
                    }
                  >
                    <td className="p-3 px-6 font-semibold text-blue-900 align-middle">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{skill.name}</span>
                        {skill.category && (
                          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                            {skill.category}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 px-6 text-gray-700 align-middle">
                      <div className="flex items-center gap-2">
                        {skill.logo && (
                          // eslint-disable-next-line @next/next/no-img-element -- Admin skill icon preview supports arbitrary external icon URLs outside next.config.ts remotePatterns
                          <img
                            src={skill.logo}
                            alt={skill.name}
                            className="w-6 h-6"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        )}
                        <span className="text-sm text-gray-500 truncate max-w-xs">
                          {skill.logo}
                        </span>
                      </div>
                    </td>
                    <td className="p-3 px-4 text-center align-middle">
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          type="button"
                          className="flex items-center bg-yellow-500 hover:bg-yellow-600 text-white px-3 py-2 rounded-lg font-semibold text-sm gap-1"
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
                          <MdEdit size={18} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="flex items-center bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-lg font-semibold text-sm gap-1"
                          onClick={() => setSkillIndexToDelete(originalIndex)}
                          title="Delete"
                        >
                          <MdDelete size={18} />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSkillEntries.length === 0 && (
                  <tr>
                    <td colSpan={3} className="p-6 text-center text-gray-500 italic">
                      {skillSearch
                        ? "Tidak ada skill yang cocok dengan pencarian."
                        : "Belum ada skill yang ditambahkan"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <Pagination
              currentPage={skillPage}
              totalItems={filteredSkillEntries.length}
              pageSize={ADMIN_PAGE_SIZE}
              onPageChange={setSkillPage}
            />
          </div>
        )}
      </div>

      {showSkillForm && (
        <ModalForm
          title={editSkillId !== null ? "Edit Skill" : "Tambah Skill"}
          onClose={() => {
            setShowSkillForm(false);
            setEditSkillId(null);
            setSkillForm(EMPTY_SKILL_FORM);
          }}
        >
          <form onSubmit={handleSkillSubmit} className="flex flex-col gap-5">
            <div>
              <label className="text-blue-900 font-bold mb-1 block">
                Nama Skill
              </label>
              <input
                type="text"
                name="name"
                placeholder="Contoh: PHP, Python, Laravel, React..."
                value={skillForm.name || ""}
                onChange={handleSkillForm}
                className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                required
              />
            </div>
            <div>
              <label className="text-blue-900 font-bold mb-1 block">
                Kategori (Opsional)
              </label>
              <select
                name="category"
                value={skillForm.category || ""}
                onChange={handleSkillForm}
                className="bg-white border border-gray-400 text-gray-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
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
              <label className="text-blue-900 font-bold mb-1 block">Logo URL</label>
              <input
                type="text"
                name="logo"
                placeholder="https://... atau /techstack/react.svg"
                value={skillForm.logo || ""}
                onChange={handleSkillForm}
                className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
                required
              />
              <p className="text-gray-600 text-sm mt-1">
                Masukkan URL http(s) lengkap atau path lokal <code>/techstack/nama.svg</code>.
              </p>
            </div>
            <div className="flex gap-2 mt-2">
              <button
                type="submit"
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold text-lg shadow"
              >
                {editSkillId !== null ? "Update" : "Tambah"}
              </button>
              <button
                type="button"
                className="bg-gray-400 hover:bg-gray-500 text-white px-6 py-3 rounded-lg font-bold text-lg shadow"
                onClick={() => {
                  setShowSkillForm(false);
                  setEditSkillId(null);
                  setSkillForm(EMPTY_SKILL_FORM);
                }}
              >
                Cancel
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
