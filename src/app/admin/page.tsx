"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FaCertificate,
  FaDatabase,
  FaLayerGroup,
  FaProjectDiagram,
  FaUserCircle,
  FaUserTie,
} from "react-icons/fa";
import { MdLogout } from "react-icons/md";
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
  { key: "projects", label: "Projects", icon: <FaProjectDiagram size={22} className="mr-3" /> },
  { key: "certificates", label: "Certificates", icon: <FaCertificate size={22} className="mr-3" /> },
  { key: "experiences", label: "Experiences", icon: <FaUserTie size={22} className="mr-3" /> },
  { key: "profile", label: "Profile", icon: <FaUserCircle size={22} className="mr-3" /> },
  { key: "sections", label: "Sections", icon: <FaLayerGroup size={22} className="mr-3" /> },
  { key: "storage", label: "Storage", icon: <FaDatabase size={22} className="mr-3" /> },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function AdminPage() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
    setLoginError("");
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
        setLoginError("Username/password salah!");
      }
    } catch {
      setLoginError("Terjadi kesalahan jaringan.");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin-logout", { method: "POST" });
    setLoggedIn(false);
    router.push("/");
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 to-blue-600 p-4">
        <div className="text-white text-lg font-semibold">Memeriksa sesi...</div>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 to-blue-600 p-4">
        <div className="max-w-sm w-full p-8 bg-white rounded-2xl shadow-2xl border border-blue-300">
          <h2 className="text-3xl font-bold mb-8 text-center text-blue-800 tracking-wide">
            Admin Login
          </h2>
          <form onSubmit={handleLogin} className="flex flex-col gap-5">
            <div>
              <label className="text-blue-900 font-bold mb-1 block">Username</label>
              <input
                type="text"
                name="username"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
              />
            </div>
            <div>
              <label className="text-blue-900 font-bold mb-1 block">Password</label>
              <input
                type="password"
                name="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-white border border-gray-400 text-gray-900 placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-200 shadow-sm p-3 rounded-lg w-full"
              />
            </div>
            {loginError && <div className="text-red-500 text-sm">{loginError}</div>}
            <button
              type="submit"
              className="bg-blue-700 hover:bg-blue-800 text-white p-3 rounded-lg font-bold mt-2 transition"
            >
              Login
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeTabMeta = TABS.find((t) => t.key === tab);

  return (
    <div className="min-h-screen flex bg-gray-100">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-64 h-screen fixed top-0 left-0 bg-blue-900 text-white shadow-2xl z-20">
        <div className="flex items-center h-20 px-8 border-b border-blue-800">
          <div className="bg-white text-blue-900 rounded-full w-12 h-12 flex items-center justify-center text-3xl font-bold mr-3">
            A
          </div>
          <span className="text-2xl font-bold tracking-wide">Admin</span>
        </div>
        <nav className="flex-1 flex flex-col py-8 px-2 gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`flex items-center w-full px-6 py-3 mb-1 rounded-lg transition font-semibold text-lg ${
                tab === t.key
                  ? "bg-blue-700 shadow-lg border-l-8 border-cyan-400"
                  : "hover:bg-blue-800/80"
              }`}
              onClick={() => setTab(t.key)}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto px-8 pb-8">
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center text-gray-200 hover:text-red-400 text-base font-semibold"
          >
            <MdLogout className="mr-2" size={20} />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar */}
      <aside className="md:hidden fixed top-0 left-0 w-full bg-blue-900 text-white flex items-center justify-between px-4 h-16 z-30 shadow-lg">
        <div className="flex items-center">
          <div className="bg-white text-blue-900 rounded-full w-10 h-10 flex items-center justify-center text-2xl font-bold mr-2">
            A
          </div>
          <span className="text-xl font-bold tracking-wide">Admin</span>
        </div>
        <select
          value={tab}
          onChange={(e) => setTab(e.target.value as TabKey)}
          className="bg-blue-800 text-white rounded px-2 py-1"
        >
          {TABS.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 md:ml-64 pt-20 md:pt-10 px-2 md:px-10 pb-10 min-h-screen bg-gradient-to-br from-gray-100 to-blue-50">
        <div className="w-full max-w-5xl mx-auto">
          <h2 className="text-3xl font-extrabold text-blue-900 mb-8 border-b-4 border-cyan-400 pb-2 tracking-wide flex items-center gap-3">
            {activeTabMeta?.icon}
            {activeTabMeta?.label}
          </h2>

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
            onClose={() => setNotification((prev) => ({ ...prev, show: false }))}
          />
        )}
      </main>
    </div>
  );
}
