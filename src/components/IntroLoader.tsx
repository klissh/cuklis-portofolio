"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";

const INTRO_SESSION_KEY = "cuklis_intro_seen";

export default function IntroLoader() {
  const [phase, setPhase] = useState<"idle" | "showing" | "exiting">("idle");
  const exitTimerRef = useRef<number>(0);
  const doneTimerRef = useRef<number>(0);

  const dismiss = useCallback(() => {
    window.clearTimeout(exitTimerRef.current);
    window.clearTimeout(doneTimerRef.current);
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    } catch {
      // Ignore storage access errors in private browsing modes
    }
    setPhase("exiting");
    doneTimerRef.current = window.setTimeout(() => {
      setPhase("idle");
    }, 420);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    try {
      if (sessionStorage.getItem(INTRO_SESSION_KEY) === "1") {
        return;
      }
    } catch {
      return;
    }

    setPhase("showing");

    exitTimerRef.current = window.setTimeout(() => {
      dismiss();
    }, 680);

    return () => {
      window.clearTimeout(exitTimerRef.current);
      window.clearTimeout(doneTimerRef.current);
    };
  }, [dismiss]);

  useEffect(() => {
    if (phase === "idle") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dismiss();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, dismiss]);

  if (phase === "idle") return null;

  return (
    <div
      role="presentation"
      aria-hidden="true"
      onClick={dismiss}
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-[#06080a] cursor-pointer transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === "exiting"
          ? "-translate-y-full opacity-0 pointer-events-none"
          : "translate-y-0 opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-5 px-6">
        <Image
          src="/logo/cuklis-logo-putih.png"
          alt=""
          width={72}
          height={72}
          priority
          className="intro-logo h-16 w-16 sm:h-[72px] sm:w-[72px] object-contain"
        />
        <div className="h-[2px] w-44 overflow-hidden rounded-full bg-white/10">
          <span className="intro-beam block h-full w-full origin-left bg-gradient-to-r from-cyan-500 via-cyan-300 to-cyan-400" />
        </div>
        <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-zinc-400">
          MUHAMMAD MUHIBUDDIN MUKHLISH
        </p>
      </div>
    </div>
  );
}
