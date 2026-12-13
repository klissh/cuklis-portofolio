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

const BLADE_INDICES = [0, 1, 2, 3, 4, 5, 6] as const;
const HOLD_MS = 1050;
const EXIT_COMPLETE_MS = 670;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function IntroLoader() {
  const [phase, setPhase] = useState<"idle" | "showing" | "exiting">("idle");
  const holdTimerRef = useRef<number>(0);
  const doneTimerRef = useRef<number>(0);
  const exitingRef = useRef(false);

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;

    window.clearTimeout(holdTimerRef.current);
    window.clearTimeout(doneTimerRef.current);

    window.__cuklisIntroStatus = "revealing";
    window.dispatchEvent(new CustomEvent(INTRO_REVEAL_EVENT));
    setPhase("exiting");

    doneTimerRef.current = window.setTimeout(() => {
      try {
        sessionStorage.setItem(INTRO_SESSION_KEY, "1");
      } catch {
        // Ignore storage access errors in private browsing modes
      }
      window.__cuklisIntroStatus = "done";
      setPhase("idle");
    }, EXIT_COMPLETE_MS);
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
    setPhase("showing");

    holdTimerRef.current = window.setTimeout(() => {
      triggerExit();
    }, HOLD_MS);

    return () => {
      window.clearTimeout(holdTimerRef.current);
      window.clearTimeout(doneTimerRef.current);
      exitingRef.current = false;
    };
  }, [triggerExit]);

  useEffect(() => {
    if (phase === "idle") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        triggerExit();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, triggerExit]);

  if (phase === "idle") return null;

  return (
    <div
      role="presentation"
      aria-hidden="true"
      onClick={triggerExit}
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden ${
        phase === "exiting" ? "pointer-events-none" : "cursor-pointer"
      }`}
    >
      <div className="absolute inset-0 grid grid-cols-7 pointer-events-none">
        {BLADE_INDICES.map((index) => {
          const delayMs = phase === "exiting" ? Math.abs(index - 3) * 45 : 0;
          return (
            <div
              key={index}
              className="h-full w-full border-r border-white/[0.04] last:border-r-0 border-b border-cyan-400/45 will-change-transform"
              style={{
                background:
                  index % 2 === 0
                    ? "linear-gradient(180deg, #06080a 0%, #090d12 94%, rgba(34, 211, 238, 0.14) 100%)"
                    : "linear-gradient(180deg, #070a0e 0%, #090d12 94%, rgba(34, 211, 238, 0.18) 100%)",
                transform:
                  phase === "exiting"
                    ? "translate3d(0, -100%, 0)"
                    : "translate3d(0, 0, 0)",
                transitionProperty: "transform",
                transitionDuration: "520ms",
                transitionTimingFunction: "cubic-bezier(0.76, 0, 0.24, 1)",
                transitionDelay: `${delayMs}ms`,
              }}
            />
          );
        })}
      </div>

      <div
        className={`relative z-10 flex flex-col items-center gap-4 px-6 text-center transition-[transform,opacity] duration-[220ms] ease-out will-change-transform ${
          phase === "exiting"
            ? "-translate-y-3 opacity-0"
            : "translate-y-0 opacity-100"
        }`}
      >
        <Image
          src="/logo/cuklis-logo-putih.png"
          alt=""
          width={72}
          height={72}
          priority
          className="intro-logo h-16 w-16 sm:h-[72px] sm:w-[72px] object-contain"
        />
        <div className="h-[2px] w-44 sm:w-52 overflow-hidden rounded-full bg-white/10">
          <span className="intro-beam block h-full w-full origin-left bg-gradient-to-r from-cyan-500 via-cyan-300 to-cyan-400 will-change-transform" />
        </div>
        <p className="intro-text font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.28em] text-zinc-300">
          MUHAMMAD MUHIBUDDIN MUKHLISH
        </p>
        <p className="intro-text font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.34em] text-cyan-400/75">
          PORTFOLIO · 2026
        </p>
      </div>
    </div>
  );
}