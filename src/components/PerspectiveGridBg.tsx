"use client";

import React, { useEffect, useRef } from "react";

type StarTier = "deep" | "mid" | "hero";

interface StarSpec {
  nx: number;
  ny: number;
  mobileKeep: boolean;
  tier: StarTier;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  vx: number;
  vy: number;
  rgb: string;
  hasSparkle: boolean;
  armLength: number;
}

interface ActiveComet {
  startTime: number;
  duration: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  tailLen: number;
  lineWidth: number;
  isBright: boolean;
  headRadius: number;
}

const BASE_RADIANT_ANGLE = 0.44; // ~25 deg upper-left to lower-right

const GRID_COLS = 13;
const GRID_ROWS = 8;
const TOTAL_STARS = GRID_COLS * GRID_ROWS; // 104 desktop, 52 mobile
const DESKTOP_RADIALS = 20;
const MOBILE_RADIALS = 12;
const HORIZONTAL_LINES = 13;
const HORIZON_RATIO = 0.51;
const Z_SPEED = 0.085;
const TARGET_FRAME_MS = 1000 / 35;

// Evenly spaced hero cells across both checkerboard parities (6 mobileKeep, 6 desktop-only)
const HERO_CELL_INDICES = new Set<number>([
  1, 8, 17, 24, 30, 38, 43, 52, 60, 67, 74, 88,
]);
const SPARKLE_CELL_INDICES = new Set<number>([8, 17, 30, 43, 60, 74]);

function fract(x: number): number {
  return x - Math.floor(x);
}

function wrapCoord(value: number, span: number): number {
  if (span <= 0) return 0;
  return ((value % span) + span) % span;
}

const STARS: StarSpec[] = Array.from({ length: TOTAL_STARS }, (_, idx) => {
  const row = Math.floor(idx / GRID_COLS);
  const col = idx % GRID_COLS;
  const mobileKeep = (row + col) % 2 === 0;

  const h1 = fract(Math.sin(idx * 12.9898 + 4.1414) * 43758.5453);
  const h2 = fract(Math.sin(idx * 78.233 + 19.31) * 28461.917);
  const h3 = fract(Math.sin(idx * 39.425 + 7.77) * 19375.319);
  const h4 = fract(Math.sin(idx * 93.173 + 2.53) * 51823.741);

  const nx = (col + 0.12 + h1 * 0.76) / GRID_COLS;
  const ny = (row + 0.12 + h2 * 0.76) / GRID_ROWS;

  let tier: StarTier = "deep";
  if (HERO_CELL_INDICES.has(idx)) {
    tier = "hero";
  } else if (idx % 3 === 1) {
    tier = "mid";
  }

  if (tier === "hero") {
    const isIceCyan = idx % 2 === 0;
    return {
      nx,
      ny,
      mobileKeep,
      tier,
      radius: 1.6 + h3 * 0.55,
      baseAlpha: 0.72 + h4 * 0.23,
      twinkleSpeed: 0.55 + h3 * 0.5,
      twinklePhase: h1 * Math.PI * 2,
      vx: (h2 > 0.5 ? 1 : -1) * (0.45 + h3 * 0.45),
      vy: -(1.15 + h4 * 0.6),
      rgb: isIceCyan ? "207, 250, 254" : "255, 255, 255",
      hasSparkle: SPARKLE_CELL_INDICES.has(idx),
      armLength: 5 + h4 * 2,
    };
  }

  if (tier === "mid") {
    const isSoftCyan = idx % 4 === 1;
    return {
      nx,
      ny,
      mobileKeep,
      tier,
      radius: 1.1 + h3 * 0.4,
      baseAlpha: 0.45 + h4 * 0.25,
      twinkleSpeed: 0.5 + h3 * 0.65,
      twinklePhase: h2 * Math.PI * 2,
      vx: (h1 > 0.5 ? 1 : -1) * (0.3 + h4 * 0.35),
      vy: -(0.7 + h3 * 0.45),
      rgb: isSoftCyan ? "165, 243, 252" : "248, 250, 252",
      hasSparkle: false,
      armLength: 0,
    };
  }

  return {
    nx,
    ny,
    mobileKeep,
    tier,
    radius: 0.7 + h3 * 0.3,
    baseAlpha: 0.2 + h4 * 0.18,
    twinkleSpeed: 0.35 + h3 * 0.5,
    twinklePhase: h1 * Math.PI * 2,
    vx: (h4 > 0.5 ? 1 : -1) * (0.15 + h1 * 0.25),
    vy: -(0.4 + h3 * 0.25),
    rgb: "203, 213, 225",
    hasSparkle: false,
    armLength: 0,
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
    let nextCometTime = simTime + 0.75;
    const activeComets: ActiveComet[] = [];

    let domeGrad: CanvasGradient | null = null;
    let radialGrad: CanvasGradient | null = null;
    let horizMaskGrad: CanvasGradient | null = null;

    const buildGradients = () => {
      if (width <= 0 || height <= 0) return;
      const horizonY = height * HORIZON_RATIO;

      const domeRadius = Math.max(width, height) * 0.55;
      const dome = ctx.createRadialGradient(
        width * 0.5,
        height * 0.18,
        0,
        width * 0.5,
        height * 0.18,
        domeRadius
      );
      dome.addColorStop(0, "rgba(34, 211, 238, 0.055)");
      dome.addColorStop(0.42, "rgba(56, 189, 248, 0.025)");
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

    const spawnComet = (t: number, isMobile: boolean) => {
      const isBright = Math.random() < 0.35;
      const angle = BASE_RADIANT_ANGLE + (Math.random() - 0.5) * 0.21;
      const travel = isBright
        ? 280 + Math.random() * 100
        : 200 + Math.random() * 80;
      const startX = width * (0.05 + Math.random() * 0.75);
      const startY = height * (0.02 + Math.random() * 0.34);

      activeComets.push({
        startTime: t,
        duration: isBright
          ? 0.85 + Math.random() * 0.4
          : 0.75 + Math.random() * 0.3,
        startX,
        startY,
        endX: startX + Math.cos(angle) * travel,
        endY: startY + Math.sin(angle) * travel,
        tailLen: isBright
          ? 120 + Math.random() * 55
          : 70 + Math.random() * 40,
        lineWidth: isBright
          ? 1.5 + Math.random() * 0.3
          : 1.0 + Math.random() * 0.2,
        isBright,
        headRadius: isBright ? 1.6 + Math.random() * 0.4 : 1.0,
      });

      const interval = isMobile
        ? 2.2 + Math.random() * 1.6
        : 1.3 + Math.random() * 1.5;
      nextCometTime = t + interval;
    };

    const drawFrame = (t: number) => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      const isMobile = width < 768;
      const horizonY = height * HORIZON_RATIO;
      const skyHeight = horizonY * 1.08;
      const floorHeight = height - horizonY;
      const centerX = width * 0.5;

      // Layer A: Soft Upper Atmospheric Halo
      if (domeGrad) {
        ctx.fillStyle = domeGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Layer B: 3-Tier Stratified Deep Starfield (no ctx.shadowBlur)
      const fadeStart = horizonY * 0.84;
      const fadeSpan = Math.max(1, skyHeight - fadeStart);

      for (let i = 0; i < TOTAL_STARS; i += 1) {
        const star = STARS[i];
        if (isMobile && !star.mobileKeep) continue;

        const x = wrapCoord(star.nx * width + t * star.vx, width);
        const y = wrapCoord(star.ny * skyHeight + t * star.vy, skyHeight);

        const horizonFade =
          y > fadeStart ? Math.max(0, 1 - (y - fadeStart) / fadeSpan) : 1;
        if (horizonFade <= 0.01) continue;

        const rx = x / width;
        const ry = y / height;
        const inTextSafeZone =
          rx >= 0.22 && rx <= 0.78 && ry >= 0.42 && ry <= 0.66;
        const safeZoneFactor = inTextSafeZone ? 0.38 : 1;

        const twinkle =
          star.tier === "deep"
            ? 0.75 + 0.25 * Math.sin(t * star.twinkleSpeed + star.twinklePhase)
            : 0.65 + 0.35 * Math.sin(t * star.twinkleSpeed + star.twinklePhase);

        const alpha = star.baseAlpha * twinkle * horizonFade * safeZoneFactor;
        if (alpha <= 0.01) continue;

        if (star.tier === "hero") {
          ctx.fillStyle = `rgba(${star.rgb}, ${(alpha * 0.13).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, star.radius * 3.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(${star.rgb}, ${(alpha * 0.24).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, star.radius * 1.85, 0, Math.PI * 2);
          ctx.fill();

          if (star.hasSparkle && !inTextSafeZone) {
            const sparkleAlpha = alpha * 0.45;
            const arm = star.armLength * (0.85 + 0.15 * twinkle);
            ctx.strokeStyle = `rgba(${star.rgb}, ${sparkleAlpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x - arm, y);
            ctx.lineTo(x + arm, y);
            ctx.moveTo(x, y - arm);
            ctx.lineTo(x, y + arm);
            ctx.stroke();
          }
        }

        ctx.fillStyle = `rgba(${star.rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layer C: Cohesive Multi-Comet Shower (0 comets on reduced motion)
      if (!reducedMotion) {
        const maxComets = isMobile ? 2 : 3;
        if (activeComets.length < maxComets && t >= nextCometTime) {
          spawnComet(t, isMobile);
        }

        for (let i = activeComets.length - 1; i >= 0; i -= 1) {
          const comet = activeComets[i];
          const progress = (t - comet.startTime) / comet.duration;
          if (progress >= 1) {
            activeComets.splice(i, 1);
            continue;
          }
          if (progress < 0) continue;

          const hx =
            comet.startX + (comet.endX - comet.startX) * progress;
          const hy =
            comet.startY + (comet.endY - comet.startY) * progress;

          const dx = comet.endX - comet.startX;
          const dy = comet.endY - comet.startY;
          const dist = Math.hypot(dx, dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;

          const tx = hx - ux * comet.tailLen;
          const ty = hy - uy * comet.tailLen;

          let env = 1;
          if (progress < 0.15) {
            env = progress / 0.15;
          } else if (progress > 0.75) {
            env = (1 - progress) / 0.25;
          }

          const safeZoneAtten =
            hy > horizonY * 0.85
              ? Math.max(
                  0.22,
                  1 - (hy - horizonY * 0.85) / (horizonY * 0.35)
                )
              : 1;
          const alpha = Math.max(0, Math.min(1, env * safeZoneAtten));
          if (alpha <= 0.01) continue;

          const tailGrad = ctx.createLinearGradient(hx, hy, tx, ty);
          if (comet.isBright) {
            tailGrad.addColorStop(
              0,
              `rgba(255, 255, 255, ${alpha.toFixed(3)})`
            );
            tailGrad.addColorStop(
              0.28,
              `rgba(34, 211, 238, ${(0.55 * alpha).toFixed(3)})`
            );
            tailGrad.addColorStop(
              0.62,
              `rgba(56, 189, 248, ${(0.18 * alpha).toFixed(3)})`
            );
            tailGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
          } else {
            tailGrad.addColorStop(
              0,
              `rgba(240, 249, 255, ${(0.78 * alpha).toFixed(3)})`
            );
            tailGrad.addColorStop(
              0.38,
              `rgba(34, 211, 238, ${(0.38 * alpha).toFixed(3)})`
            );
            tailGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
          }

          ctx.save();
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = comet.lineWidth;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          if (comet.isBright) {
            const haloRadius = comet.headRadius * 4.5;
            const headGlow = ctx.createRadialGradient(
              hx,
              hy,
              0,
              hx,
              hy,
              haloRadius
            );
            headGlow.addColorStop(
              0,
              `rgba(255, 255, 255, ${(0.45 * alpha).toFixed(3)})`
            );
            headGlow.addColorStop(
              0.4,
              `rgba(34, 211, 238, ${(0.22 * alpha).toFixed(3)})`
            );
            headGlow.addColorStop(1, "rgba(34, 211, 238, 0)");
            ctx.fillStyle = headGlow;
            ctx.beginPath();
            ctx.arc(hx, hy, haloRadius, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = `rgba(255, 255, 255, ${(0.95 * alpha).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(hx, hy, comet.headRadius, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }
      }

      // Lower Layer: Meditative 3D Perspective Floor Grid (100% preserved, 0 horizon line)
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
        activeComets.length = 0;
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
      className="pointer-events-none absolute -top-24 inset-x-0 bottom-0 overflow-hidden"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[14%] bg-gradient-to-r from-[#06080a] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-[14%] bg-gradient-to-l from-[#06080a] to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#06080a] via-[#06080a]/75 to-transparent" />
    </div>
  );
}