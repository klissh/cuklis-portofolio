"use client";

import React, { useEffect, useMemo, useRef } from "react";

interface ScrollStatementProps {
  text?: string | null;
}

export default function ScrollStatement({ text }: ScrollStatementProps) {
  const words = useMemo(() => {
    const trimmed = text?.trim();
    return trimmed ? trimmed.split(/\s+/) : [];
  }, [text]);

  const sectionRef = useRef<HTMLElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (words.length === 0) return;
    const section = sectionRef.current;
    if (!section) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;
    let listenersActive = false;

    const setAllOpaque = () => {
      for (let i = 0; i < words.length; i += 1) {
        const span = wordRefs.current[i];
        if (span) {
          span.style.opacity = "1";
        }
      }
    };

    const updateOpacity = () => {
      rafId = 0;
      if (motionQuery.matches) {
        setAllOpaque();
        return;
      }

      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const rawProgress =
        (vh * 0.85 - rect.top) / (vh * 0.55 + rect.height * 0.35);
      const progress = Math.min(1, Math.max(0, rawProgress));

      for (let i = 0; i < words.length; i += 1) {
        const span = wordRefs.current[i];
        if (!span) continue;
        const start = (i / words.length) * 0.82;
        const end = start + 0.18;
        const local = Math.min(
          1,
          Math.max(0, (progress - start) / (end - start))
        );
        const opacity = 0.28 + local * 0.72;
        span.style.opacity = opacity.toFixed(3);
      }
    };

    const scheduleUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateOpacity);
    };

    const detachListeners = () => {
      if (!listenersActive) return;
      listenersActive = false;
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const attachListeners = () => {
      if (listenersActive) return;
      listenersActive = true;
      window.addEventListener("scroll", scheduleUpdate, { passive: true });
      window.addEventListener("resize", scheduleUpdate, { passive: true });
    };

    if (motionQuery.matches) {
      setAllOpaque();
    } else {
      updateOpacity();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !motionQuery.matches) {
            updateOpacity();
            attachListeners();
          } else {
            updateOpacity();
            detachListeners();
          }
        }
      },
      {
        rootMargin: "120px 0px 120px 0px",
        threshold: 0,
      }
    );

    observer.observe(section);

    const handleMotionChange = () => {
      if (motionQuery.matches) {
        detachListeners();
        setAllOpaque();
      } else {
        updateOpacity();
      }
    };

    motionQuery.addEventListener("change", handleMotionChange);

    return () => {
      observer.disconnect();
      motionQuery.removeEventListener("change", handleMotionChange);
      detachListeners();
    };
  }, [words.length]);

  if (words.length === 0) return null;

  return (
    <section
      ref={sectionRef}
      aria-label="Engineering philosophy"
      className="w-full border-y border-white/[0.06]"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <p className="text-xl sm:text-2xl md:text-3xl font-semibold tracking-tight leading-[1.45] text-zinc-100">
          {words.map((word, index) => (
            <React.Fragment key={`${index}-${word}`}>
              <span
                ref={(el) => {
                  wordRefs.current[index] = el;
                }}
                className="scroll-statement-word transition-opacity duration-150 ease-out"
                style={{ opacity: 0.28 }}
              >
                {word}
              </span>
              {index < words.length - 1 ? " " : ""}
            </React.Fragment>
          ))}
        </p>
      </div>
    </section>
  );
}