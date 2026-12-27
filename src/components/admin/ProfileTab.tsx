"use client";

import { useCallback, useEffect, useState } from "react";
import ImageUploadPreview from "@/components/admin/ImageUploadPreview";
import { uploadAdminFile, type NotifyFn, type Profile } from "@/types/portfolio";

interface ProfileTabProps {
  notify: NotifyFn;
}

const INPUT_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";
const LABEL_CLS = "block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5";
const FILE_CLS = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20";

export default function ProfileTab({ notify }: ProfileTabProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileForm, setProfileForm] = useState<Partial<Profile>>({});
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [profileCvFile, setProfileCvFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/profile");
      const data = (await res.json().catch(() => null)) as Profile | null;
      if (!res.ok) {
        notify("Gagal memuat profile!", "error");
        return;
      }

      setProfile(data);
      if (!data) {
        setProfileForm({});
        return;
      }

      let titlesString = "";
      if (data.titles) {
        try {
          const parsed: unknown = Array.isArray(data.titles)
            ? data.titles
            : JSON.parse(data.titles);
          titlesString = Array.isArray(parsed) ? parsed.join(", ") : "";
        } catch {
          titlesString = "";
        }
      }

      setProfileForm({
        name: data.name,
        photo_url: data.photo_url,
        cv_url: data.cv_url,
        bio: data.bio,
        description: data.description || "",
        titles: titlesString,
      });
    } catch {
      notify("Terjadi kesalahan jaringan saat memuat profile!", "error");
    }
  }, [notify]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleFieldChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setProfileForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      let photoUrl = profileForm.photo_url || "";
      let cvUrl = profileForm.cv_url || "";

      if (profileImageFile) {
        try {
          photoUrl = await uploadAdminFile(profileImageFile, "profile-images");
        } catch (err) {
          notify(
            err instanceof Error
              ? err.message
              : "Gagal mengupload foto profil!",
            "error"
          );
          return;
        }
      }

      if (profileCvFile) {
        try {
          cvUrl = await uploadAdminFile(profileCvFile, "cv-files");
        } catch (err) {
          notify(
            err instanceof Error ? err.message : "Gagal mengupload file CV!",
            "error"
          );
          return;
        }
      }

      let titles = profileForm.titles;
      if (typeof titles === "string" && !titles.startsWith("[")) {
        titles = JSON.stringify(
          titles
            .split(",")
            .map((t) => t.trim())
            .filter((t) => t.length > 0)
        );
      }

      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profileForm,
          photo_url: photoUrl,
          cv_url: cvUrl,
          titles,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        notify(data?.error || "Gagal update profile!", "error");
        return;
      }

      notify("Profile berhasil diupdate!", "success");
      setProfileImageFile(null);
      setProfileCvFile(null);
      fetchProfile();
    } catch {
      notify("Gagal update profile!", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="mb-6">
          <h2 className="font-bold text-slate-900 text-base sm:text-lg">
            Informasi Profil Publik
          </h2>
          <p className="text-xs text-slate-500">
            Data ini ditampilkan pada bagian Hero, About Me, dan tombol Download CV.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 max-w-3xl">
          <div>
            <label className={LABEL_CLS}>Full Name</label>
            <input
              type="text"
              name="name"
              placeholder="Name"
              value={profileForm.name || ""}
              onChange={handleFieldChange}
              required
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>
              Titles / Roles (Pisah dengan koma)
            </label>
            <input
              type="text"
              name="titles"
              placeholder="Software Developer, AI/ML Engineer, Full-Stack Developer"
              value={profileForm.titles || ""}
              onChange={handleFieldChange}
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Short Bio</label>
            <textarea
              name="bio"
              rows={2}
              placeholder="Ringkasan singkat satu-dua kalimat"
              value={profileForm.bio || ""}
              onChange={handleFieldChange}
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>
              About Me Description
            </label>
            <textarea
              name="description"
              placeholder="Narasi lengkap untuk section About Me..."
              value={profileForm.description || ""}
              onChange={handleFieldChange}
              rows={4}
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <div>
              <label className={LABEL_CLS}>Profile Photo</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setProfileImageFile(e.target.files[0]);
                  }
                }}
                className={FILE_CLS}
              />
              <ImageUploadPreview
                file={profileImageFile}
                currentUrl={profile?.photo_url}
                alt="Profile photo preview"
                fit="cover"
                onClearFile={() => setProfileImageFile(null)}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>CV File (PDF, maks 10 MB)</label>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setProfileCvFile(e.target.files[0]);
                  }
                }}
                className={FILE_CLS}
              />
              {profileCvFile && (
                <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs">
                  <span className="truncate font-medium text-cyan-900">
                    Dipilih: {profileCvFile.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setProfileCvFile(null)}
                    className="shrink-0 font-semibold text-rose-600 hover:text-rose-700"
                  >
                    Clear
                  </button>
                </div>
              )}
              {profile?.cv_url && (
                <div className="mt-2.5">
                  <a
                    href={profile.cv_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-xs font-semibold text-cyan-700 hover:text-cyan-800 underline"
                  >
                    Lihat CV saat ini ↗
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed px-6 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {isSubmitting ? "Saving..." : "Update Profile"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
