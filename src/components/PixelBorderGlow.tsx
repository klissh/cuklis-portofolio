"use client";

import React, { useEffect, useRef } from "react";

interface PixelBorderGlowProps {
  isHovered?: boolean;
  borderRadius?: number;
}

interface PerimeterBuffers {
  count: number;
  xs: Float32Array;
  ys: Float32Array;
  us: Float32Array;
  ds: Float32Array;
  ditherThresholds: Float32Array;
  twinklePhases: Float32Array;
  colorRolls: Float32Array;
}

const CELL_STEP = 4;
const PIXEL_SIZE = 2.75;
const PERIMETER_BAND = 24;
const TARGET_FRAME_MS = 1000 / 35;
const ORBIT_SPEED = 0.21; // 1 full orbit in ~4.76s
const PRIMARY_TRAIL = 0.3;
const PRIMARY_LEAD = 0.035;
const ECHO_TRAIL = 0.18;
const ECHO_LEAD = 0.025;
const RIM_ARC_LEN = 0.18;

const COLOR_WHITE = "#ffffff";
const COLOR_ICE = "#e0f2fe";
const COLOR_CYAN = "#22d3ee";
const COLOR_TEAL = "#2dd4bf";
const COLOR_SKY = "#38bdf8";

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const;

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash2D(gx: number, gy: number): number {
  const s = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function sdRoundedBox(
  px: number,
  py: number,
  hw: number,
  hh: number,
  r: number
): number {
  const qx = Math.abs(px) - (hw - r);
  const qy = Math.abs(py) - (hh - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function perimeterUFromPoint(
  cx: number,
  cy: number,
  width: number,
  height: number,
  r: number
): number {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const bx = Math.max(0, hw - r);
  const by = Math.max(0, hh - r);
  const sw = 2 * bx;
  const sh = 2 * by;
  const arc = 0.5 * Math.PI * r;
  const total = 2 * sw + 2 * sh + 4 * arc;
  if (total <= 0) return 0;

  const dx = cx - hw;
  const dy = cy - hh;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);

  let s = 0;
  if (ax > bx && ay > by) {
    // Corner Voronoi sectors
    if (dx >= 0 && dy < 0) {
      const theta = Math.atan2(dy + by, dx - bx);
      const t = Math.max(0, Math.min(1, (theta + Math.PI * 0.5) / (Math.PI * 0.5)));
      s = sw + t * arc;
    } else if (dx >= 0 && dy >= 0) {
      const theta = Math.atan2(dy - by, dx - bx);
      const t = Math.max(0, Math.min(1, theta / (Math.PI * 0.5)));
      s = sw + arc + sh + t * arc;
    } else if (dx < 0 && dy >= 0) {
      const theta = Math.atan2(dy - by, dx + bx);
      const t = Math.max(0, Math.min(1, (theta - Math.PI * 0.5) / (Math.PI * 0.5)));
      s = 2 * sw + 2 * arc + sh + t * arc;
    } else {
      const theta = Math.atan2(dy + by, dx + bx);
      const t = Math.max(0, Math.min(1, (theta + Math.PI) / (Math.PI * 0.5)));
      s = 2 * sw + 3 * arc + 2 * sh + t * arc;
    }
  } else if (ax <= bx && (ay > by || hh - ay <= hw - ax)) {
    // Top or Bottom straight edges
    s = dy < 0 ? dx + bx : sw + arc + sh + arc + (bx - dx);
  } else {
    // Right or Left straight edges
    s = dx >= 0 ? sw + arc + (dy + by) : 2 * sw + 3 * arc + sh + (by - dy);
  }

  return fract(s / total);
}

function pointAtPerimeterU(
  u: number,
  width: number,
  height: number,
  r: number,
  inset = 0
): [number, number] {
  const iw = Math.max(2, width - inset * 2);
  const ih = Math.max(2, height - inset * 2);
  const ir = Math.max(1, Math.min(r - inset, iw * 0.5, ih * 0.5));
  const sw = Math.max(0, iw - 2 * ir);
  const sh = Math.max(0, ih - 2 * ir);
  const arc = 0.5 * Math.PI * ir;
  const total = 2 * sw + 2 * sh + 4 * arc;
  let s = fract(u) * total;

  if (s <= sw) return [inset + ir + s, inset];
  s -= sw;
  if (s <= arc) {
    const ang = -Math.PI * 0.5 + (s / (arc || 1)) * (Math.PI * 0.5);
    return [inset + iw - ir + Math.cos(ang) * ir, inset + ir + Math.sin(ang) * ir];
  }
  s -= arc;
  if (s <= sh) return [inset + iw, inset + ir + s];
  s -= sh;
  if (s <= arc) {
    const ang = (s / (arc || 1)) * (Math.PI * 0.5);
    return [
      inset + iw - ir + Math.cos(ang) * ir,
      inset + ih - ir + Math.sin(ang) * ir,
    ];
  }
  s -= arc;
  if (s <= sw) return [inset + iw - ir - s, inset + ih];
  s -= sw;
  if (s <= arc) {
    const ang = Math.PI * 0.5 + (s / (arc || 1)) * (Math.PI * 0.5);
    return [inset + ir + Math.cos(ang) * ir, inset + ih - ir + Math.sin(ang) * ir];
  }
  s -= arc;
  if (s <= sh) return [inset, inset + ih - ir - s];
  s -= sh;
  const ang = Math.PI + (s / (arc || 1)) * (Math.PI * 0.5);
  return [inset + ir + Math.cos(ang) * ir, inset + ir + Math.sin(ang) * ir];
}

function buildPerimeterBuffers(
  width: number,
  height: number,
  borderRadius: number
): PerimeterBuffers {
  const cols = Math.floor(width / CELL_STEP);
  const rows = Math.floor(height / CELL_STEP);
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(borderRadius, hw, hh);
  const offset = (CELL_STEP - PIXEL_SIZE) * 0.5;

  const tempX: number[] = [];
  const tempY: number[] = [];
  const tempU: number[] = [];
  const tempD: number[] = [];
  const tempDither: number[] = [];
  const tempPhase: number[] = [];
  const tempColor: number[] = [];

  for (let row = 0; row < rows; row += 1) {
    const y = row * CELL_STEP + offset;
    const cy = row * CELL_STEP + CELL_STEP * 0.5;
    const py = cy - hh;
    const nearTopOrBottom =
      cy <= PERIMETER_BAND + r || cy >= height - PERIMETER_BAND - r;

    for (let col = 0; col < cols; col += 1) {
      const cx = col * CELL_STEP + CELL_STEP * 0.5;
      if (
        !nearTopOrBottom &&
        cx > PERIMETER_BAND &&
        cx < width - PERIMETER_BAND
      ) {
        continue;
      }

      const px = cx - hw;
      const sd = sdRoundedBox(px, py, hw, hh, r);
      const distFromEdge = -sd;

      if (distFromEdge < 0 || distFromEdge > PERIMETER_BAND) {
        continue;
      }

      const x = col * CELL_STEP + offset;
      const bayer = BAYER_4X4[(row & 3) * 4 + (col & 3)] / 16;
      const h1 = hash2D(col, row);
      const h2 = hash2D(col + 41, row + 83);

      tempX.push(x);
      tempY.push(y);
      tempU.push(perimeterUFromPoint(cx, cy, width, height, r));
      tempD.push(distFromEdge);
      tempDither.push(bayer * 0.58 + h1 * 0.42);
      tempPhase.push(h1 * Math.PI * 2);
      tempColor.push(h2);
    }
  }

  return {
    count: tempX.length,
    xs: Float32Array.from(tempX),
    ys: Float32Array.from(tempY),
    us: Float32Array.from(tempU),
    ds: Float32Array.from(tempD),
    ditherThresholds: Float32Array.from(tempDither),
    twinklePhases: Float32Array.from(tempPhase),
    colorRolls: Float32Array.from(tempColor),
  };
}

function cometArcEnergy(
  headU: number,
  cellU: number,
  trailLen: number,
  leadLen: number
): { energy: number; isHead: boolean } {
  const trailDist = (headU - cellU + 1) % 1;
  if (trailDist <= trailLen) {
    return {
      energy: Math.pow(1 - trailDist / trailLen, 1.35),
      isHead: trailDist <= 0.055,
    };
  }
  const leadDist = (cellU - headU + 1) % 1;
  if (leadDist <= leadLen) {
    return {
      energy: Math.pow(1 - leadDist / leadLen, 1.65),
      isHead: true,
    };
  }
  return { energy: 0, isHead: false };
}

function drawRimArc(
  ctx: CanvasRenderingContext2D,
  headU: number,
  arcLen: number,
  width: number,
  height: number,
  r: number,
  intensity: number
) {
  const segments = 18;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";

  for (let s = 0; s < segments; s += 1) {
    const t0 = s / segments;
    const t1 = (s + 1) / segments;
    const u0 = fract(headU - arcLen * (1 - t0));
    const u1 = fract(headU - arcLen * (1 - t1));
    const [x0, y0] = pointAtPerimeterU(u0, width, height, r, 0.75);
    const [x1, y1] = pointAtPerimeterU(u1, width, height, r, 0.75);

    const alpha = Math.pow(t1, 1.8) * 0.85 * intensity;
    if (alpha <= 0.01) continue;

    ctx.strokeStyle =
      t1 > 0.82
        ? `rgba(224, 242, 254, ${alpha.toFixed(3)})`
        : `rgba(34, 211, 238, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
}

export default function PixelBorderGlow({
  isHovered = false,
  borderRadius = 18,
}: PixelBorderGlowProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoveredRef = useRef(isHovered);

  useEffect(() => {
    hoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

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
    let simTime = 0.72;
    let hoverBoost = hoveredRef.current ? 1.24 : 1.0;

    let buffers: PerimeterBuffers = {
      count: 0,
      xs: new Float32Array(0),
      ys: new Float32Array(0),
      us: new Float32Array(0),
      ds: new Float32Array(0),
      ditherThresholds: new Float32Array(0),
      twinklePhases: new Float32Array(0),
      colorRolls: new Float32Array(0),
    };

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(1, Math.floor(rect.width));
      const nextH = Math.max(1, Math.floor(rect.height));
      if (nextW === width && nextH === height && buffers.count > 0) return;

      width = nextW;
      height = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buffers = buildPerimeterBuffers(width, height, borderRadius);
    };

    const drawFrame = (t: number) => {
      if (width <= 0 || height <= 0 || buffers.count === 0) return;
      ctx.clearRect(0, 0, width, height);

      const targetBoost = hoveredRef.current ? 1.24 : 1.0;
      hoverBoost += (targetBoost - hoverBoost) * 0.16;

      const headU = fract(t * ORBIT_SPEED);
      const echoU = fract(headU + 0.5);
      const r = Math.min(borderRadius, width * 0.5, height * 0.5);

      // 1. Optical head aura + synchronized rim light arc (NO ctx.shadowBlur)
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const [hx, hy] = pointAtPerimeterU(headU, width, height, r, 0.75);
      const glowRadius = 46 * hoverBoost;
      const headGlow = ctx.createRadialGradient(hx, hy, 0, hx, hy, glowRadius);
      headGlow.addColorStop(
        0,
        `rgba(224, 242, 254, ${(0.28 * Math.min(1.15, hoverBoost)).toFixed(3)})`
      );
      headGlow.addColorStop(0.32, "rgba(34, 211, 238, 0.16)");
      headGlow.addColorStop(0.68, "rgba(45, 212, 191, 0.05)");
      headGlow.addColorStop(1, "rgba(6, 8, 10, 0)");
      ctx.fillStyle = headGlow;
      ctx.fillRect(
        hx - glowRadius,
        hy - glowRadius,
        glowRadius * 2,
        glowRadius * 2
      );

      drawRimArc(
        ctx,
        headU,
        RIM_ARC_LEN,
        width,
        height,
        r,
        Math.min(1.2, hoverBoost)
      );
      drawRimArc(ctx, echoU, RIM_ARC_LEN * 0.65, width, height, r, 0.28);

      // 2. Dithered pixel matrix comet + opposite reflection
      const {
        count,
        xs,
        ys,
        us,
        ds,
        ditherThresholds,
        twinklePhases,
        colorRolls,
      } = buffers;

      for (let i = 0; i < count; i += 1) {
        const u = us[i];
        const primary = cometArcEnergy(headU, u, PRIMARY_TRAIL, PRIMARY_LEAD);
        const echo = cometArcEnergy(echoU, u, ECHO_TRAIL, ECHO_LEAD);
        const echoScaled = echo.energy * 0.28;

        const arcEnergy = Math.max(primary.energy, echoScaled);
        if (arcEnergy <= 0.01) continue;

        const d = ds[i];
        const depthFactor = Math.pow(1 - d / PERIMETER_BAND, 1.45);
        const shimmer = 0.84 + 0.16 * Math.sin(t * 4.2 + twinklePhases[i]);
        const signal = arcEnergy * depthFactor * shimmer * hoverBoost;

        const isDenseHead = primary.isHead && d <= 8;
        const cutoff = isDenseHead
          ? ditherThresholds[i] * 0.12
          : ditherThresholds[i] * (0.24 + (d / PERIMETER_BAND) * 0.64);
        if (signal <= cutoff) continue;

        let color: string;
        if (isDenseHead) {
          color = d <= 4 && primary.energy > 0.68 ? COLOR_WHITE : COLOR_CYAN;
        } else if (d <= 6 && primary.energy > 0.62) {
          color = COLOR_ICE;
        } else if (d <= 15) {
          color = colorRolls[i] < 0.62 ? COLOR_CYAN : COLOR_TEAL;
        } else {
          color = COLOR_SKY;
        }

        ctx.fillStyle = color;
        ctx.globalAlpha = Math.min(0.98, Math.max(0.16, signal * 1.22));
        ctx.fillRect(xs[i], ys[i], PIXEL_SIZE, PIXEL_SIZE);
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
        hoverBoost = 1.0;
        drawFrame(0.72);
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
    drawFrame(0.72);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncSize();
            drawFrame(reducedMotion ? 0.72 : simTime);
          })
        : null;
    resizeObserver?.observe(canvas);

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
    intersectionObserver?.observe(canvas);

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
  }, [borderRadius]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[2] block h-full w-full rounded-[18px]"
    />
  );
}