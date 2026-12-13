"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";

export const INTRO_SESSION_KEY = "cuklis_intro_seen";
export const INTRO_REVEAL_EVENT = "cuklis:intro-reveal";
export type IntroStatus = "showing" | "revealing" | "done";

declare global {
  interface Window {
    __cuklisIntroStatus?: IntroStatus;
  }
}

const STAGE_2_MS = 850;
const EXIT_START_MS = 1550;
const EXIT_DURATION_MS = 470;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function IntroLoader() {
  const [stage, setStage] = useState<
    "idle" | "blueprint" | "typewriter" | "exiting"
  >("idle");
  const stage2TimerRef = useRef<number>(0);
  const exitTimerRef = useRef<number>(0);
  const doneTimerRef = useRef<number>(0);
  const exitingRef = useRef(false);

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;

    window.clearTimeout(stage2TimerRef.current);
    window.clearTimeout(exitTimerRef.current);
    window.clearTimeout(doneTimerRef.current);

    window.__cuklisIntroStatus = "revealing";
    window.dispatchEvent(new CustomEvent(INTRO_REVEAL_EVENT));
    setStage("exiting");

    doneTimerRef.current = window.setTimeout(() => {
      try {
        sessionStorage.setItem(INTRO_SESSION_KEY, "1");
      } catch {
        // Ignore storage access errors in private browsing modes
      }
      window.__cuklisIntroStatus = "done";
      setStage("idle");
    }, EXIT_DURATION_MS);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
    } catch {
      alreadySeen = true;
    }

    if (prefersReducedMotion || alreadySeen) {
      window.__cuklisIntroStatus = "done";
      window.dispatchEvent(new CustomEvent(INTRO_REVEAL_EVENT));
      return;
    }

    exitingRef.current = false;
    window.__cuklisIntroStatus = "showing";
    setStage("blueprint");

    stage2TimerRef.current = window.setTimeout(() => {
      setStage("typewriter");
    }, STAGE_2_MS);

    exitTimerRef.current = window.setTimeout(() => {
      triggerExit();
    }, EXIT_START_MS);

    return () => {
      window.clearTimeout(stage2TimerRef.current);
      window.clearTimeout(exitTimerRef.current);
      window.clearTimeout(doneTimerRef.current);
      exitingRef.current = false;
    };
  }, [triggerExit]);

  useEffect(() => {
    if (stage === "idle") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        triggerExit();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stage, triggerExit]);

  if (stage === "idle") return null;

  const isTypewriterPhase = stage === "typewriter" || stage === "exiting";

  return (
    <div
      role="presentation"
      aria-hidden="true"
      onClick={triggerExit}
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#06080a] transition-[transform,opacity] duration-[450ms] ease-[cubic-bezier(0.76,0,0.24,1)] will-change-transform ${
        stage === "exiting"
          ? "-translate-y-full opacity-0 pointer-events-none"
          : "translate-y-0 opacity-100 cursor-pointer"
      }`}
    >
      <div className="relative flex min-h-[140px] w-full max-w-xl flex-col items-center justify-center px-6 text-center">
        {/* Act 1: Technical Blueprint Stage */}
        <div
          className={`absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-150 ease-out will-change-transform ${
            isTypewriterPhase
              ? "opacity-0 scale-95 pointer-events-none"
              : "opacity-100 scale-100"
          }`}
        >
          <div className="relative flex h-16 w-16 items-center justify-center overflow-visible">
            <span className="intro-guide-x pointer-events-none absolute -left-16 -right-16 top-0 border-t border-dashed border-white/15 origin-center" />
            <span className="intro-guide-x pointer-events-none absolute -left-16 -right-16 bottom-0 border-b border-dashed border-white/15 origin-center" />
            <span className="intro-guide-y pointer-events-none absolute -bottom-12 -top-12 left-0 border-l border-dashed border-white/15 origin-center" />
            <span className="intro-guide-y pointer-events-none absolute -bottom-12 -top-12 right-0 border-r border-dashed border-white/15 origin-center" />

            <span className="pointer-events-none absolute -left-2 -top-2 font-mono text-[10px] leading-none text-cyan-400/80">
              ×
            </span>
            <span className="pointer-events-none absolute -bottom-2 -right-2 font-mono text-[10px] leading-none text-cyan-400/80">
              ×
            </span>
            <span className="pointer-events-none absolute -right-14 top-1/2 -translate-y-1/2 font-mono text-[10px] tracking-wider text-cyan-400/80">
              64 px
            </span>

            <Image
              src="/logo/cuklis-logo-putih.png"
              alt=""
              width={64}
              height={64}
              priority
              className="intro-logo h-16 w-16 object-contain"
            />

            <span className="intro-sweep pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-cyan-300/20 to-transparent will-change-transform" />
          </div>
        </div>

        {/* Hairline Divider & Act 2: Kinetic Typography + Cyan Block Cursor */}
        <div
          className={`mb-4 h-px w-44 sm:w-64 bg-white/15 transition-[opacity,transform] duration-200 will-change-transform ${
            isTypewriterPhase
              ? "opacity-100 scale-x-100"
              : "opacity-0 scale-x-50"
          }`}
        />

        {isTypewriterPhase && (
          <div className="flex flex-col items-center gap-2">
            <div className="relative inline-block max-w-full">
              <span className="intro-reveal-1 block text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                Muhammad Muhibuddin Mukhlish
              </span>
              <span className="intro-cursor-1 pointer-events-none absolute inset-y-[10%] left-0 w-full border-r-[3px] border-cyan-400 will-change-transform" />
            </div>

            <div className="relative inline-block max-w-full">
              <span className="intro-reveal-2 block font-mono text-xs sm:text-sm tracking-[0.16em] uppercase text-zinc-400">
                Software · AI/ML · Full-Stack
              </span>
              <span className="intro-cursor-2 pointer-events-none absolute inset-y-[12%] left-0 w-full border-r-[3px] border-cyan-400 will-change-transform" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}