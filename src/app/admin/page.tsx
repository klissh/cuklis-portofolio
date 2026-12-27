"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FaCertificate,
  FaDatabase,
  FaExternalLinkAlt,
  FaLayerGroup,
  FaProjectDiagram,
  FaUserCircle,
  FaUserTie,
} from "react-icons/fa";
import { MdLogout } from "react-icons/md";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Toast from "@/components/Toast";
import ProjectsTab from "@/components/admin/ProjectsTab";
import CertificatesTab from "@/components/admin/CertificatesTab";
import ExperiencesTab from "@/components/admin/ExperiencesTab";
import ProfileTab from "@/components/admin/ProfileTab";
import SkillsTab from "@/components/admin/SkillsTab";
import StorageTab from "@/components/admin/StorageTab";
import type { NotificationType } from "@/types/portfolio";

const TABS = [
  {
    key: "projects",
    label: "Projects",
    description: "Kelola showcase project, kategori, tech stack, dan studi kasus.",
    icon: FaProjectDiagram,
  },
  {
    key: "certificates",
    label: "Certificates",
    description: "Kelola sertifikasi profesional, penerbit, tahun, dan credential ID.",
    icon: FaCertificate,
  },
  {
    key: "experiences",
    label: "Experiences",
    description: "Kelola riwayat pengalaman kerja, urutan timeline, dan logo institusi.",
    icon: FaUserTie,
  },
  {
    key: "profile",
    label: "Profile",
    description: "Perbarui nama, role utama, bio, deskripsi About Me, foto, dan CV.",
    icon: FaUserCircle,
  },
  {
    key: "sections",
    label: "Skills",
    description: "Kelola tech stack, kategori grup skill, dan ikon teknologi.",
    icon: FaLayerGroup,
  },
  {
    key: "storage",
    label: "Storage",
    description: "Audit dan bersihkan file tidak terpakai di Supabase Storage.",
    icon: FaDatabase,
  },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function AdminPage() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [tab, setTab] = useState<TabKey>("projects");
  const [notification, setNotification] = useState<{
    show: boolean;
    message: string;
    type: NotificationType;
  }>({ show: false, message: "", type: "success" });

  const router = useRouter();

  const notify = useCallback((message: string, type: NotificationType) => {
    setNotification({ show: true, message, type });
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin-session")
      .then((res) => {
        if (!active) return;
        setLoggedIn(res.ok);
      })
      .catch(() => {
        if (!active) return;
        setLoggedIn(false);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loginLoading) return;
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        setLoggedIn(true);
        setLoginError("");
      } else {
        setLoginError("Username atau password salah.");
      }
    } catch {
      setLoginError("Terjadi kesalahan jaringan.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin-logout", { method: "POST" });
    setLoggedIn(false);
    router.push("/");
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4 text-slate-300">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-6 py-4 shadow-xl">
          <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-sm font-medium tracking-wide">
            Memeriksa sesi admin...
          </span>
        </div>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-white p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <span className="inline-flex items-center rounded-full bg-cyan-50 border border-cyan-200 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-cyan-700">
              Portfolio CMS
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900 tracking-tight">
              Admin Sign In
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Masuk untuk mengelola konten portofolio.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                name="username"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                name="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>

            {loginError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {loginLoading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-center">
            <Link
              href="/"
              className="text-xs font-semibold text-slate-500 hover:text-cyan-700 transition-colors"
            >
              ← Back to Portfolio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeTabMeta = TABS.find((t) => t.key === tab) ?? TABS[0];
  const ActiveIcon = activeTabMeta.icon;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:fixed md:inset-y-0 md:left-0 flex-col bg-slate-950 text-slate-100 border-r border-slate-800 z-20">
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400 text-slate-950 font-extrabold text-sm">
              C
            </span>
            <div>
              <p className="text-sm font-bold text-white leading-none">
                Portfolio CMS
              </p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-cyan-400 leading-none">
                Dashboard
              </p>
            </div>
          </div>
        </div>

        <nav
          aria-label="Admin navigation"
          className="flex-1 flex flex-col gap-1 p-3 overflow-y-auto"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-3 w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                    : "text-slate-400 border border-transparent hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon size={16} className="shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-1.5">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between w-full rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-cyan-300 transition-colors"
          >
            <span>View Site</span>
            <FaExternalLinkAlt size={12} />
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2.5 w-full rounded-xl px-3.5 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition-colors"
          >
            <MdLogout size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header & Scrollable Pill Navigation */}
      <header className="md:hidden sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800">
        <div className="flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400 text-slate-950 font-extrabold text-xs">
              C
            </span>
            <span className="text-sm font-bold tracking-tight">
              Portfolio CMS
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-cyan-300"
            >
              <span>View Site</span>
              <FaExternalLinkAlt size={10} />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              <MdLogout size={14} />
              <span>Logout</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Mobile admin navigation"
          className="flex items-center gap-2 overflow-x-auto px-4 pb-3"
        >
          {TABS.map((t) => {
            const isActive = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`shrink-0 min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-cyan-400 text-slate-950"
                    : "bg-white/10 text-slate-200 hover:bg-white/15"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 md:ml-64">
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-5">
          <div className="max-w-6xl mx-auto flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-cyan-400">
              <ActiveIcon size={18} />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {activeTabMeta.label}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 truncate">
                {activeTabMeta.description}
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
          {tab === "projects" && <ProjectsTab notify={notify} />}
          {tab === "certificates" && <CertificatesTab notify={notify} />}
          {tab === "experiences" && <ExperiencesTab notify={notify} />}
          {tab === "profile" && <ProfileTab notify={notify} />}
          {tab === "sections" && <SkillsTab notify={notify} />}
          {tab === "storage" && <StorageTab notify={notify} />}
        </div>

        {notification.show && (
          <Toast
            message={notification.message}
            type={notification.type}
            onClose={() =>
              setNotification((prev) => ({ ...prev, show: false }))
            }
          />
        )}
      </main>
    </div>
  );
}
