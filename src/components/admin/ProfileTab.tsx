"use client";

import { useCallback, useEffect, useState } from "react";
import { uploadAdminFile, type NotifyFn, type Profile } from "@/types/portfolio";

interface ProfileTabProps {
  notify: NotifyFn;
}

export default function ProfileTab({ notify }: ProfileTabProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileForm, setProfileForm] = useState<Partial<Profile>>({});
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [profileCvFile, setProfileCvFile] = useState<File | null>(null);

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
    let photoUrl = profileForm.photo_url || "";
    let cvUrl = profileForm.cv_url || "";

    if (profileImageFile) {
      try {
        photoUrl = await uploadAdminFile(profileImageFile, "profile-images");
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Gagal mengupload foto profil!",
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

    try {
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

      if (res.ok) {
        notify("Profile berhasil diupdate!", "success");
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        notify(data?.error || "Gagal update profile!", "error");
        return;
      }
    } catch {
      notify("Gagal update profile!", "error");
      return;
    }

    setProfileImageFile(null);
    setProfileCvFile(null);
    fetchProfile();
  };

  return (
    <section>
      <div className="bg-white rounded-2xl shadow-2xl p-8 border border-blue-200 flex flex-col md:flex-row gap-10 items-center">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 flex-1">
          <div>
            <label className="text-blue-900 font-bold mb-1 block">Name</label>
            <input
              type="text"
              name="name"
              placeholder="Name"
              value={profileForm.name || ""}
              onChange={handleFieldChange}
              required
              className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
            />
          </div>
          <div>
            <label className="text-blue-900 font-bold mb-1 block">Photo</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setProfileImageFile(e.target.files[0]);
                }
              }}
              className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
            />
          </div>
          <div>
            <label className="text-blue-900 font-bold mb-1 block">Bio</label>
            <textarea
              name="bio"
              placeholder="Bio"
              value={profileForm.bio || ""}
              onChange={handleFieldChange}
              className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
            />
          </div>
          <div>
            <label className="text-blue-900 font-bold mb-1 block">
              Deskripsi Tambahan
            </label>
            <textarea
              name="description"
              placeholder="Deskripsi tambahan untuk bagian Hello, I'm..."
              value={profileForm.description || ""}
              onChange={handleFieldChange}
              rows={4}
              className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
            />
          </div>
          <div>
            <label className="text-blue-900 font-bold mb-1 block">
              Titles (boleh lebih dari satu, pisahkan dengan koma)
            </label>
            <input
              type="text"
              name="titles"
              placeholder="Web Developer, Content Creator"
              value={profileForm.titles || ""}
              onChange={handleFieldChange}
              className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
            />
          </div>
          <div>
            <label className="text-blue-900 font-bold mb-1 block">
              CV File (PDF)
            </label>
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setProfileCvFile(e.target.files[0]);
                }
              }}
              className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
            />
            {profile?.cv_url && (
              <div className="mt-2">
                <a
                  href={profile.cv_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 underline text-sm"
                >
                  Lihat CV saat ini
                </a>
              </div>
            )}
          </div>
          <button
            type="submit"
            className="bg-blue-700 hover:bg-blue-800 text-white px-6 py-3 rounded-lg font-bold text-lg shadow mt-2"
          >
            Update Profile
          </button>
        </form>
        {profile?.photo_url && (
          // eslint-disable-next-line @next/next/no-img-element -- Admin preview supports arbitrary external image URLs outside next.config.ts remotePatterns
          <img
            src={profile.photo_url}
            alt="Profile"
            className="w-48 h-48 rounded-full object-cover border-4 border-cyan-300 shadow-xl"
          />
        )}
      </div>
    </section>
  );
}
