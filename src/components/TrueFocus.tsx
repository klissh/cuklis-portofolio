"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface TrueFocusProps {
  items: string[];
  intervalMs?: number;
}

interface FocusRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export default function TrueFocus({ items, intervalMs = 2600 }: TrueFocusProps) {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [focusRect, setFocusRect] = useState<FocusRect>({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  });

  const safeIndex = items.length > 0 ? currentIndex % items.length : 0;

  const measureRect = useCallback(() => {
    const container = containerRef.current;
    const activeEl = itemRefs.current[safeIndex];
    if (!container || !activeEl) return;

    const parentRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    setFocusRect({
      x: activeRect.left - parentRect.left,
      y: activeRect.top - parentRect.top,
      width: activeRect.width,
      height: activeRect.height,
    });
  }, [safeIndex]);

  useEffect(() => {
    if (shouldReduceMotion || isPaused || items.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % items.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [items.length, intervalMs, isPaused, shouldReduceMotion]);

  useEffect(() => {
    measureRect();
    const container = containerRef.current;
    const resizeObserver =
      typeof ResizeObserver !== "undefined" && container
        ? new ResizeObserver(measureRect)
        : null;
    if (container && resizeObserver) {
      resizeObserver.observe(container);
    }

    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) measureRect();
      });
    }

    window.addEventListener("resize", measureRect);
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      window.removeEventListener("resize", measureRect);
    };
  }, [measureRect, items]);

  if (items.length === 0) return null;

  return (
    <div
      ref={containerRef}
      onMouseLeave={() => setIsPaused(false)}
      className="relative mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-3 sm:gap-x-7 max-w-full sm:max-w-4xl px-4"
    >
      {items.map((item, index) => {
        const isActive = Boolean(shouldReduceMotion) || index === safeIndex;
        return (
          <button
            key={`${item}-${index}`}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            type="button"
            onClick={() => setCurrentIndex(index)}
            onMouseEnter={() => {
              setIsPaused(true);
              setCurrentIndex(index);
            }}
            onFocus={() => {
              setIsPaused(true);
              setCurrentIndex(index);
            }}
            onBlur={() => setIsPaused(false)}
            className={`relative cursor-pointer select-none rounded min-h-[40px] max-w-full break-words px-2 py-1 text-base sm:text-2xl lg:text-[26px] font-extrabold tracking-tight transition-[filter,opacity,color] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              isActive ? "text-white opacity-100" : "text-zinc-300 opacity-45"
            }`}
            style={{
              filter: shouldReduceMotion
                ? "none"
                : isActive
                ? "blur(0px)"
                : "blur(2.5px)",
            }}
          >
            {item}
          </button>
        );
      })}

      {!shouldReduceMotion && focusRect.width > 0 && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0"
          initial={false}
          animate={{
            x: focusRect.x - 8,
            y: focusRect.y - 4,
            width: focusRect.width + 16,
            height: focusRect.height + 8,
          }}
          transition={{
            type: "spring",
            stiffness: 280,
            damping: 26,
            mass: 0.7,
          }}
        >
          <span className="absolute -top-1 -left-1 h-3.5 w-3.5 rounded-[2px] border-t-[3px] border-l-[3px] border-cyan-400 drop-shadow-[0_0_6px_rgba(34,211,238,0.65)]" />
          <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-[2px] border-t-[3px] border-r-[3px] border-cyan-400 drop-shadow-[0_0_6px_rgba(34,211,238,0.65)]" />
          <span className="absolute -bottom-1 -left-1 h-3.5 w-3.5 rounded-[2px] border-b-[3px] border-l-[3px] border-cyan-400 drop-shadow-[0_0_6px_rgba(34,211,238,0.65)]" />
          <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-[2px] border-b-[3px] border-r-[3px] border-cyan-400 drop-shadow-[0_0_6px_rgba(34,211,238,0.65)]" />
        </motion.div>
      )}
    </div>
  );
}
