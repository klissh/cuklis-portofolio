"use client";

import React, { useEffect, useRef } from "react";

interface StrandConfig {
  yRatio: number;
  ampFactor: number;
  freq1: number;
  freq2: number;
  speed1: number;
  speed2: number;
  phase: number;
  isCyan: boolean;
  alpha: number;
  lineWidth: number;
}

const STRANDS: StrandConfig[] = Array.from({ length: 16 }, (_, i) => {
  const t = i / 15;
  const isCyan = i === 3 || i === 8 || i === 12;
  return {
    yRatio: 0.24 + t * 0.52,
    ampFactor: 0.045 + ((i * 7) % 5) * 0.011,
    freq1: 1.4 + (i % 4) * 0.35,
    freq2: 2.7 + ((i + 2) % 3) * 0.55,
    speed1: 0.35 + (i % 5) * 0.06,
    speed2: -0.24 - (i % 4) * 0.05,
    phase: i * 0.68,
    isCyan,
    alpha: isCyan ? 0.24 : 0.07 + (1 - Math.abs(t - 0.5) * 2) * 0.09,
    lineWidth: isCyan ? 1.35 : 1,
  };
});

export default function AmbientWave() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    let isInView = true;
    let isTabVisible = !document.hidden;
    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastDrawTime = 0;
    let simTime = 0;

    const TARGET_FRAME_MS = 1000 / 35;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (t: number) => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      const isMobile = width < 768;
      const activeStrands = isMobile ? STRANDS.filter((_, idx) => idx % 2 === 0) : STRANDS;
      const segments = isMobile ? 32 : 56;
      const opacityMul = isMobile ? 0.45 : 1;

      for (const strand of activeStrands) {
        const baseY = height * strand.yRatio;
        const amp = height * strand.ampFactor * (isMobile ? 0.72 : 1);

        ctx.beginPath();
        ctx.lineWidth = strand.lineWidth;
        ctx.strokeStyle = strand.isCyan
          ? `rgba(34, 211, 238, ${(strand.alpha * opacityMul).toFixed(3)})`
          : `rgba(226, 232, 240, ${(strand.alpha * opacityMul).toFixed(3)})`;

        for (let s = 0; s <= segments; s++) {
          const nx = s / segments;
          const x = nx * width;
          const envelope = Math.sin(nx * Math.PI);
          const wave1 = Math.sin(nx * Math.PI * strand.freq1 + t * strand.speed1 + strand.phase);
          const wave2 = Math.sin(nx * Math.PI * strand.freq2 + t * strand.speed2 + strand.phase * 0.5);
          const y = baseY + (wave1 * 0.68 + wave2 * 0.32) * amp * envelope;

          if (s === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      if (reducedMotion || !isInView || !isTabVisible) {
        rafId = 0;
        return;
      }

      if (now - lastDrawTime >= TARGET_FRAME_MS) {
        const dt = lastDrawTime ? Math.min((now - lastDrawTime) / 1000, 0.1) : 0.016;
        lastDrawTime = now;
        simTime += dt;
        drawFrame(simTime);
      }

      rafId = requestAnimationFrame(tick);
    };

    const startOrStop = () => {
      if (reducedMotion) {
        stopLoop();
        drawFrame(0);
        return;
      }
      if (isInView && isTabVisible && !rafId) {
        lastDrawTime = 0;
        rafId = requestAnimationFrame(tick);
      } else if (!isInView || !isTabVisible) {
        stopLoop();
      }
    };

    syncSize();
    drawFrame(0);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncSize();
            drawFrame(simTime);
          })
        : null;
    resizeObserver?.observe(container);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              isInView = entry ? entry.isIntersecting : true;
              startOrStop();
            },
            { threshold: 0.01 }
          )
        : null;
    intersectionObserver?.observe(container);

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      startOrStop();
    };
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      startOrStop();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    motionQuery.addEventListener("change", onMotionChange);
    startOrStop();

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden"
      style={{
        maskImage:
          "linear-gradient(to bottom, transparent 0%, black 18%, black 70%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, transparent 0%, black 18%, black 70%, transparent 100%)",
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06080a] via-transparent to-[#06080a] opacity-75" />
    </div>
  );
}
