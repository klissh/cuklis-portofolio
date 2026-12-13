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

const TOTAL_STARS = 46;
const MOBILE_STARS = 24;
const DESKTOP_RADIALS = 20;
const MOBILE_RADIALS = 12;
const HORIZONTAL_LINES = 13;
const HORIZON_RATIO = 0.48;
const Z_SPEED = 0.085;
const TARGET_FRAME_MS = 1000 / 35;

function fract(x: number): number {
  return x - Math.floor(x);
}

const STARS: StarSpec[] = Array.from({ length: TOTAL_STARS }, (_, i) => {
  const h1 = fract(Math.sin(i * 12.9898 + 4.1414) * 43758.5453);
  const h2 = fract(Math.sin(i * 78.233 + 19.31) * 28461.917);
  const h3 = fract(Math.sin(i * 39.425 + 7.77) * 19375.319);
  const h4 = fract(Math.sin(i * 93.173 + 2.53) * 51823.741);

  let nx = 0.03 + h1 * 0.94;
  const ny = 0.03 + h2 * 0.88;

  // Gently push stars away from the center text zone to avoid visual clutter
  if (nx > 0.28 && nx < 0.72 && ny > 0.34 && ny < 0.84) {
    nx = nx < 0.5 ? 0.05 + (nx - 0.28) * 0.95 : 0.75 + (nx - 0.5) * 0.95;
  }

  return {
    nx,
    ny,
    radius: 0.4 + h3 * 0.4,
    baseAlpha: 0.14 + h4 * 0.26,
    twinkleSpeed: 0.35 + h3 * 0.55,
    twinklePhase: h1 * Math.PI * 2,
    driftSpeed: 0.0018 + h4 * 0.0024,
    isCyan: i % 5 === 2,
  };
});

function computeRowOpacity(z: number): number {
  if (z <= 0.08) return 0;
  if (z <= 0.72) {
    return 0.11 * Math.pow((z - 0.08) / 0.64, 1.35);
  }
  return 0.11 * Math.pow(Math.max(0, 1 - (z - 0.72) / 0.28), 1.25);
}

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
    let simTime = 3.2;

    let domeGrad: CanvasGradient | null = null;
    let radialGrad: CanvasGradient | null = null;
    let horizMaskGrad: CanvasGradient | null = null;

    const buildGradients = () => {
      if (width <= 0 || height <= 0) return;
      const horizonY = height * HORIZON_RATIO;

      const domeRadius = Math.max(width * 0.56, height * 0.58);
      const dome = ctx.createRadialGradient(
        width * 0.5,
        height * 0.24,
        0,
        width * 0.5,
        height * 0.24,
        domeRadius
      );
      dome.addColorStop(0, "rgba(148, 163, 184, 0.045)");
      dome.addColorStop(0.38, "rgba(34, 211, 238, 0.025)");
      dome.addColorStop(1, "rgba(6, 8, 10, 0)");
      domeGrad = dome;

      const rad = ctx.createLinearGradient(0, horizonY, 0, height);
      rad.addColorStop(0, "rgba(165, 195, 215, 0)");
      rad.addColorStop(0.18, "rgba(165, 195, 215, 0.015)");
      rad.addColorStop(0.62, "rgba(165, 195, 215, 0.11)");
      rad.addColorStop(0.88, "rgba(165, 195, 215, 0.08)");
      rad.addColorStop(1, "rgba(165, 195, 215, 0)");
      radialGrad = rad;

      const hMask = ctx.createLinearGradient(0, 0, width, 0);
      hMask.addColorStop(0, "rgba(165, 195, 215, 0)");
      hMask.addColorStop(0.14, "rgba(165, 195, 215, 1)");
      hMask.addColorStop(0.86, "rgba(165, 195, 215, 1)");
      hMask.addColorStop(1, "rgba(165, 195, 215, 0)");
      horizMaskGrad = hMask;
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

      // Layer 1: Soft Atmospheric Dome behind upper Hero
      if (domeGrad) {
        ctx.fillStyle = domeGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Layer 2: Micro Starfield (0% -> ~48% height, zero horizon buildup)
      const starCount = isMobile ? MOBILE_STARS : TOTAL_STARS;
      for (let i = 0; i < starCount; i += 1) {
        const star = STARS[i];
        const driftedNy = fract(star.ny - t * star.driftSpeed);
        const x = star.nx * width;
        const y = driftedNy * horizonY * 0.92;

        const horizonFade =
          driftedNy > 0.72 ? Math.max(0, 1 - (driftedNy - 0.72) / 0.28) : 1;
        const twinkle =
          0.6 + 0.4 * Math.sin(t * star.twinkleSpeed + star.twinklePhase);
        const alpha = star.baseAlpha * twinkle * horizonFade;
        if (alpha <= 0.01) continue;

        ctx.fillStyle = star.isCyan
          ? `rgba(165, 243, 252, ${alpha.toFixed(3)})`
          : `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layer 3: Meditative 3D Perspective Floor Grid (no explicit horizon line)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, width, floorHeight);
      ctx.clip();

      ctx.lineWidth = 1;
      const radialCount = isMobile ? MOBILE_RADIALS : DESKTOP_RADIALS;

      if (radialGrad) {
        ctx.strokeStyle = radialGrad;
        for (let i = 0; i < radialCount; i += 1) {
          const u = radialCount > 1 ? (i / (radialCount - 1)) * 2 - 1 : 0;
          const bottomX = centerX + u * width * 1.48;
          const edgeAtten = Math.max(
            0.16,
            1 - Math.pow(Math.abs(u), 1.9) * 0.65
          );

          ctx.globalAlpha = edgeAtten;
          ctx.beginPath();
          ctx.moveTo(centerX, horizonY);
          ctx.lineTo(bottomX, height);
          ctx.stroke();
        }
      }

      if (horizMaskGrad) {
        ctx.strokeStyle = horizMaskGrad;
        for (let i = 0; i < HORIZONTAL_LINES; i += 1) {
          const z = fract(i / HORIZONTAL_LINES + t * Z_SPEED);
          const rowAlpha = computeRowOpacity(z);
          if (rowAlpha <= 0.002) continue;

          const y = horizonY + Math.pow(z, 2.35) * floorHeight;
          ctx.globalAlpha = rowAlpha;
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
        drawFrame(3.2);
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
    drawFrame(3.2);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncSize();
            drawFrame(reducedMotion ? 3.2 : simTime);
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
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[14%] bg-gradient-to-r from-[#06080a] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-[14%] bg-gradient-to-l from-[#06080a] to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#06080a]/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#06080a] via-[#06080a]/75 to-transparent" />
    </div>
  );
}