"use client";

import React, { useEffect, useRef } from "react";

interface StarSpec {
  nx: number;
  ny: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  driftSpeed: number;
  isCyan: boolean;
}

const TOTAL_STARS = 38;
const MOBILE_STARS = 22;
const DESKTOP_RADIALS = 18;
const MOBILE_RADIALS = 12;
const HORIZONTAL_LINES = 14;
const HORIZON_RATIO = 0.48;
const TARGET_FRAME_MS = 1000 / 35;

function fract(x: number): number {
  return x - Math.floor(x);
}

const STARS: StarSpec[] = Array.from({ length: TOTAL_STARS }, (_, i) => {
  const h1 = fract(Math.sin(i * 12.9898 + 4.1414) * 43758.5453);
  const h2 = fract(Math.sin(i * 78.233 + 19.31) * 28461.917);
  const h3 = fract(Math.sin(i * 39.425 + 7.77) * 19375.319);
  const h4 = fract(Math.sin(i * 93.173 + 2.53) * 51823.741);

  return {
    nx: 0.03 + h1 * 0.94,
    ny: 0.04 + h2 * 0.9,
    radius: 0.55 + h3 * 0.35,
    baseAlpha: 0.18 + h4 * 0.32,
    twinkleSpeed: 0.45 + h3 * 0.7,
    twinklePhase: h1 * Math.PI * 2,
    driftSpeed: 0.0025 + h4 * 0.0035,
    isCyan: i % 4 === 1,
  };
});

export default function PerspectiveGridBg() {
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

    let horizonGlowGrad: CanvasGradient | null = null;
    let horizonBandGrad: CanvasGradient | null = null;
    let radialSlateGrad: CanvasGradient | null = null;
    let radialCyanGrad: CanvasGradient | null = null;
    let horizSlateGrad: CanvasGradient | null = null;
    let horizCyanGrad: CanvasGradient | null = null;

    const buildGradients = () => {
      if (width <= 0 || height <= 0) return;
      const horizonY = height * HORIZON_RATIO;

      const glowRadius = Math.max(width * 0.52, 260);
      const glow = ctx.createRadialGradient(
        width * 0.5,
        horizonY,
        0,
        width * 0.5,
        horizonY,
        glowRadius
      );
      glow.addColorStop(0, "rgba(34, 211, 238, 0.08)");
      glow.addColorStop(0.45, "rgba(14, 116, 144, 0.03)");
      glow.addColorStop(1, "rgba(6, 8, 10, 0)");
      horizonGlowGrad = glow;

      const band = ctx.createLinearGradient(0, horizonY - 46, 0, horizonY + 52);
      band.addColorStop(0, "rgba(6, 8, 10, 0)");
      band.addColorStop(0.48, "rgba(6, 8, 10, 0.62)");
      band.addColorStop(0.52, "rgba(34, 211, 238, 0.045)");
      band.addColorStop(1, "rgba(6, 8, 10, 0)");
      horizonBandGrad = band;

      const radSlate = ctx.createLinearGradient(0, horizonY, 0, height);
      radSlate.addColorStop(0, "rgba(148, 163, 184, 0)");
      radSlate.addColorStop(0.14, "rgba(148, 163, 184, 0.08)");
      radSlate.addColorStop(0.65, "rgba(148, 163, 184, 0.14)");
      radSlate.addColorStop(1, "rgba(148, 163, 184, 0.04)");
      radialSlateGrad = radSlate;

      const radCyan = ctx.createLinearGradient(0, horizonY, 0, height);
      radCyan.addColorStop(0, "rgba(34, 211, 238, 0)");
      radCyan.addColorStop(0.14, "rgba(34, 211, 238, 0.07)");
      radCyan.addColorStop(0.65, "rgba(34, 211, 238, 0.12)");
      radCyan.addColorStop(1, "rgba(34, 211, 238, 0.03)");
      radialCyanGrad = radCyan;

      const hSlate = ctx.createLinearGradient(0, 0, width, 0);
      hSlate.addColorStop(0, "rgba(148, 163, 184, 0)");
      hSlate.addColorStop(0.18, "rgba(148, 163, 184, 0.14)");
      hSlate.addColorStop(0.5, "rgba(148, 163, 184, 0.16)");
      hSlate.addColorStop(0.82, "rgba(148, 163, 184, 0.14)");
      hSlate.addColorStop(1, "rgba(148, 163, 184, 0)");
      horizSlateGrad = hSlate;

      const hCyan = ctx.createLinearGradient(0, 0, width, 0);
      hCyan.addColorStop(0, "rgba(34, 211, 238, 0)");
      hCyan.addColorStop(0.22, "rgba(34, 211, 238, 0.09)");
      hCyan.addColorStop(0.5, "rgba(34, 211, 238, 0.13)");
      hCyan.addColorStop(0.78, "rgba(34, 211, 238, 0.09)");
      hCyan.addColorStop(1, "rgba(34, 211, 238, 0)");
      horizCyanGrad = hCyan;
    };

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildGradients();
    };

    const drawFrame = (t: number) => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      const isMobile = width < 768;
      const horizonY = height * HORIZON_RATIO;
      const floorHeight = height - horizonY;
      const centerX = width * 0.5;

      // 1. Upper Layer: Subtle Starfield (0% -> ~48%)
      const starCount = isMobile ? MOBILE_STARS : TOTAL_STARS;
      for (let i = 0; i < starCount; i += 1) {
        const star = STARS[i];
        const driftedNy = fract(star.ny - t * star.driftSpeed);
        const x = star.nx * width;
        const y = driftedNy * horizonY * 0.96;

        const horizonFade =
          driftedNy > 0.78 ? Math.max(0, 1 - (driftedNy - 0.78) / 0.22) : 1;
        const twinkle =
          0.62 + 0.38 * Math.sin(t * star.twinkleSpeed + star.twinklePhase);
        const alpha = star.baseAlpha * twinkle * horizonFade;
        if (alpha <= 0.01) continue;

        ctx.fillStyle = star.isCyan
          ? `rgba(34, 211, 238, ${alpha.toFixed(3)})`
          : `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Horizon Atmospheric Mist & Soft Blending Band
      if (horizonGlowGrad) {
        ctx.save();
        ctx.translate(centerX, horizonY);
        ctx.scale(1, 0.36);
        ctx.translate(-centerX, -horizonY);
        ctx.fillStyle = horizonGlowGrad;
        ctx.fillRect(0, horizonY - height, width, height * 2);
        ctx.restore();
      }

      if (horizonBandGrad) {
        ctx.fillStyle = horizonBandGrad;
        ctx.fillRect(0, horizonY - 46, width, 98);
      }

      // 3. Lower Layer: Moving 3D Perspective Floor Grid (48% -> 100%)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, width, floorHeight);
      ctx.clip();

      ctx.lineWidth = 1;
      const radialCount = isMobile ? MOBILE_RADIALS : DESKTOP_RADIALS;

      for (let i = 0; i < radialCount; i += 1) {
        const u = radialCount > 1 ? (i / (radialCount - 1)) * 2 - 1 : 0;
        const bottomX = centerX + u * width * 1.45;
        const edgeAtten = Math.max(
          0.18,
          1 - Math.pow(Math.abs(u), 1.8) * 0.65
        );
        const isCenterAccent = Math.abs(u) < 0.34;

        ctx.globalAlpha = edgeAtten;
        ctx.strokeStyle =
          isCenterAccent && radialCyanGrad
            ? radialCyanGrad
            : radialSlateGrad || "rgba(148, 163, 184, 0.12)";
        ctx.beginPath();
        ctx.moveTo(centerX, horizonY);
        ctx.lineTo(bottomX, height);
        ctx.stroke();
      }

      const scrollOffset = fract(t * 0.45);
      for (let i = 0; i < HORIZONTAL_LINES; i += 1) {
        const z = (i + scrollOffset) / HORIZONTAL_LINES;
        const y = horizonY + Math.pow(z, 2.2) * floorHeight;
        const horizonFade = Math.pow(z, 1.35);
        const bottomFade = z > 0.9 ? (1 - z) / 0.1 : 1;
        const alpha = Math.max(0, Math.min(1, horizonFade * bottomFade));
        if (alpha <= 0.01) continue;

        ctx.globalAlpha = alpha;
        ctx.strokeStyle =
          horizSlateGrad || "rgba(148, 163, 184, 0.14)";
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();

        if (horizCyanGrad) {
          ctx.globalAlpha = alpha * 0.72;
          ctx.strokeStyle = horizCyanGrad;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
      }

      ctx.restore();
      ctx.globalAlpha = 1;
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
        const dt = lastDrawTime
          ? Math.min((now - lastDrawTime) / 1000, 0.1)
          : 0.016;
        lastDrawTime = now;
        simTime += dt;
        drawFrame(simTime);
      }

      rafId = requestAnimationFrame(tick);
    };

    const startOrStop = () => {
      if (reducedMotion) {
        stopLoop();
        drawFrame(0.35);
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
    drawFrame(reducedMotion ? 0.35 : simTime);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncSize();
            drawFrame(reducedMotion ? 0.35 : simTime);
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
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#06080a]/55 via-transparent to-[#06080a]/85" />
    </div>
  );
}