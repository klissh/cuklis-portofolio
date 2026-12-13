"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";

export const INTRO_REVEAL_EVENT = "cuklis:intro-reveal";
export type IntroStatus = "showing" | "revealing" | "done";

declare global {
  interface Window {
    __cuklisIntroStatus?: IntroStatus;
  }
}

const BLUEPRINT_FADEOUT_MS = 950;
const TYPEWRITER_START_MS = 1180;
const EXIT_START_MS = 2350;
const EXIT_UNMOUNT_MS = 630;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function IntroLoader() {
  const [phase, setPhase] = useState<
    "blueprint" | "blueprint-out" | "typewriter" | "exiting" | "done"
  >("blueprint");

  const fadeOutTimerRef = useRef<number>(0);
  const typewriterTimerRef = useRef<number>(0);
  const exitTimerRef = useRef<number>(0);
  const doneTimerRef = useRef<number>(0);
  const exitingRef = useRef(false);
  const scrollLockedRef = useRef(false);
  const prevOverflowRef = useRef("");

  const unlockScroll = useCallback(() => {
    if (!scrollLockedRef.current) return;
    document.documentElement.style.overflow = prevOverflowRef.current;
    scrollLockedRef.current = false;
  }, []);

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;

    window.clearTimeout(fadeOutTimerRef.current);
    window.clearTimeout(typewriterTimerRef.current);
    window.clearTimeout(exitTimerRef.current);
    window.clearTimeout(doneTimerRef.current);

    unlockScroll();

    window.__cuklisIntroStatus = "revealing";
    window.dispatchEvent(new CustomEvent(INTRO_REVEAL_EVENT));
    setPhase("exiting");

    doneTimerRef.current = window.setTimeout(() => {
      window.__cuklisIntroStatus = "done";
      setPhase("done");
    }, EXIT_UNMOUNT_MS);
  }, [unlockScroll]);

  useIsomorphicLayoutEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      unlockScroll();
      window.__cuklisIntroStatus = "done";
      window.dispatchEvent(new CustomEvent(INTRO_REVEAL_EVENT));
      setPhase("done");
      return;
    }

    prevOverflowRef.current = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    scrollLockedRef.current = true;

    if (!window.location.hash || window.location.hash === "#home") {
      window.scrollTo(0, 0);
    }

    exitingRef.current = false;
    window.__cuklisIntroStatus = "showing";
    setPhase("blueprint");

    fadeOutTimerRef.current = window.setTimeout(() => {
      setPhase("blueprint-out");
    }, BLUEPRINT_FADEOUT_MS);

    typewriterTimerRef.current = window.setTimeout(() => {
      setPhase("typewriter");
    }, TYPEWRITER_START_MS);

    exitTimerRef.current = window.setTimeout(() => {
      triggerExit();
    }, EXIT_START_MS);

    return () => {
      window.clearTimeout(fadeOutTimerRef.current);
      window.clearTimeout(typewriterTimerRef.current);
      window.clearTimeout(exitTimerRef.current);
      window.clearTimeout(doneTimerRef.current);
      unlockScroll();
      exitingRef.current = false;
    };
  }, [triggerExit, unlockScroll]);

  useEffect(() => {
    if (phase === "done") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        triggerExit();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, triggerExit]);

  if (phase === "done") return null;

  const isBlueprintPhase = phase === "blueprint" || phase === "blueprint-out";
  const isTypewriterPhase = phase === "typewriter" || phase === "exiting";

  return (
    <div
      role="presentation"
      aria-hidden="true"
      onClick={triggerExit}
      className={`intro-loader-root fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#06080a] transition-transform duration-[600ms] ease-[cubic-bezier(0.76,0,0.24,1)] will-change-transform ${
        phase === "exiting"
          ? "-translate-y-full pointer-events-none"
          : "translate-y-0 cursor-pointer"
      }`}
    >
      {/* Act 1: Full-Viewport Architectural Blueprint */}
      {isBlueprintPhase && (
        <div
          className={`absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-200 ease-out will-change-transform ${
            phase === "blueprint-out"
              ? "opacity-0 scale-95 pointer-events-none"
              : "opacity-100 scale-100"
          }`}
        >
          <span
            className="intro-guide-x pointer-events-none absolute inset-x-0 border-t border-dashed border-white/[0.08] origin-center"
            style={{ top: "calc(50% - var(--intro-frame-half))" }}
          />
          <span
            className="intro-guide-x pointer-events-none absolute inset-x-0 border-t border-dashed border-white/[0.08] origin-center"
            style={{ top: "calc(50% + var(--intro-frame-half))" }}
          />
          <span
            className="intro-guide-y pointer-events-none absolute inset-y-0 border-l border-dashed border-white/[0.08] origin-center"
            style={{ left: "calc(50% - var(--intro-frame-half))" }}
          />
          <span
            className="intro-guide-y pointer-events-none absolute inset-y-0 border-l border-dashed border-white/[0.08] origin-center"
            style={{ left: "calc(50% + var(--intro-frame-half))" }}
          />

          <div className="relative flex h-[88px] w-[88px] sm:h-[112px] sm:w-[112px] items-center justify-center border border-white/15 bg-[#06080a]">
            <span className="pointer-events-none absolute -left-[5px] -top-[6px] font-mono text-[10px] leading-none text-cyan-400/60">
              +
            </span>
            <span className="pointer-events-none absolute -right-[5px] -top-[6px] font-mono text-[10px] leading-none text-cyan-400/60">
              +
            </span>
            <span className="pointer-events-none absolute -bottom-[6px] -left-[5px] font-mono text-[10px] leading-none text-cyan-400/60">
              +
            </span>
            <span className="pointer-events-none absolute -bottom-[6px] -right-[5px] font-mono text-[10px] leading-none text-cyan-400/60">
              +
            </span>

            <span className="pointer-events-none absolute -top-px inset-x-0 h-px overflow-hidden">
              <span className="intro-edge-sweep block h-full w-full bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent will-change-transform" />
            </span>
            <span className="pointer-events-none absolute -bottom-px inset-x-0 h-px overflow-hidden">
              <span className="intro-edge-sweep block h-full w-full bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent will-change-transform" />
            </span>

            <Image
              src="/logo/cuklis-logo-putih.png"
              alt=""
              width={72}
              height={72}
              priority
              className="intro-logo h-14 w-14 sm:h-[72px] sm:w-[72px] object-contain"
            />

            <span className="pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[11px] tracking-widest text-cyan-300/60">
              112 × 112
            </span>
          </div>
        </div>
      )}

      {/* Act 2: Commanding Kinetic Typewriter + Noticeable Hold */}
      {isTypewriterPhase && (
        <div className="w-full border-y border-white/[0.08] px-6 py-8 sm:py-11">
          <div className="mx-auto flex max-w-5xl flex-col items-center justify-center gap-3.5 text-center">
            <div className="relative inline-block max-w-full">
              <span
                className="intro-reveal-1 block font-extrabold tracking-tight leading-[1.12] text-white"
                style={{ fontSize: "clamp(1.5rem, 4.2vw, 3.5rem)" }}
              >
                Muhammad Muhibuddin Mukhlish
              </span>
              <span className="intro-cursor-1 pointer-events-none absolute inset-y-[8%] left-0 w-full border-r-[3px] border-cyan-400 will-change-transform" />
            </div>

            <div className="relative inline-block max-w-full">
              <span className="intro-reveal-2 block text-[11px] sm:text-xs md:text-sm font-medium uppercase tracking-[0.28em] text-cyan-300/80">
                SOFTWARE DEVELOPER · AI/ML · FULL-STACK
              </span>
              <span className="intro-cursor-2 pointer-events-none absolute inset-y-[12%] left-0 w-full border-r-[3px] border-cyan-400 will-change-transform" />
            </div>
          </div>
        </div>
      )}

      {/* Subtle Bottom Skip Hint */}
      <p
        className={`intro-hint pointer-events-none absolute bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[11px] uppercase tracking-widest text-zinc-500 transition-opacity duration-200 ${
          phase === "exiting" ? "opacity-0" : ""
        }`}
      >
        Click or press Esc to skip
      </p>

      {/* Bottom Curtain Edge Hairline */}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-400/75 to-transparent" />
    </div>
  );
}