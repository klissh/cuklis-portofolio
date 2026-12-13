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
const PIXEL_SIZE = 2.65;
const PERIMETER_BAND = 20;
const TARGET_FRAME_MS = 1000 / 35;
const ORBIT_SPEED = 0.2; // 1 revolution every 5.0 seconds
const PRIMARY_TAIL = 0.215;
const PRIMARY_NOSE = 0.025;
const ECHO_TAIL = 0.14;
const ECHO_NOSE = 0.02;

// Locked Cuklis Cyan/Teal/Sky/Ice-White palette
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
  const wEdge = Math.max(0, width - 2 * r);
  const hEdge = Math.max(0, height - 2 * r);
  const arc = 0.5 * Math.PI * r;
  const total = 2 * wEdge + 2 * hEdge + 4 * arc;
  if (total <= 0) return 0;

  let s = 0;
  if (cx >= r && cx <= width - r) {
    s =
      cy <= height * 0.5
        ? cx - r
        : wEdge + arc + hEdge + arc + (width - r - cx);
  } else if (cy >= r && cy <= height - r) {
    s =
      cx > width * 0.5
        ? wEdge + arc + (cy - r)
        : 2 * wEdge + 3 * arc + hEdge + (height - r - cy);
  } else if (cx > width - r && cy < r) {
    const ang = Math.atan2(cy - r, cx - (width - r));
    const t = Math.max(0, Math.min(1, (ang + Math.PI * 0.5) / (Math.PI * 0.5)));
    s = wEdge + t * arc;
  } else if (cx > width - r && cy > height - r) {
    const ang = Math.atan2(cy - (height - r), cx - (width - r));
    const t = Math.max(0, Math.min(1, ang / (Math.PI * 0.5)));
    s = wEdge + arc + hEdge + t * arc;
  } else if (cx < r && cy > height - r) {
    const ang = Math.atan2(cy - (height - r), cx - r);
    const t = Math.max(0, Math.min(1, (ang - Math.PI * 0.5) / (Math.PI * 0.5)));
    s = 2 * wEdge + 2 * arc + hEdge + t * arc;
  } else {
    const ang = Math.atan2(cy - r, cx - r);
    const t = Math.max(0, Math.min(1, (ang + Math.PI) / (Math.PI * 0.5)));
    s = 2 * wEdge + 3 * arc + 2 * hEdge + t * arc;
  }

  return fract(s / total);
}

function pointAtPerimeterU(
  u: number,
  width: number,
  height: number,
  r: number
): [number, number] {
  const wEdge = Math.max(0, width - 2 * r);
  const hEdge = Math.max(0, height - 2 * r);
  const arc = 0.5 * Math.PI * r;
  const total = 2 * wEdge + 2 * hEdge + 4 * arc;
  let s = fract(u) * total;

  if (s <= wEdge) return [r + s, 0];
  s -= wEdge;
  if (s <= arc) {
    const ang = -Math.PI * 0.5 + (s / (arc || 1)) * (Math.PI * 0.5);
    return [width - r + Math.cos(ang) * r, r + Math.sin(ang) * r];
  }
  s -= arc;
  if (s <= hEdge) return [width, r + s];
  s -= hEdge;
  if (s <= arc) {
    const ang = (s / (arc || 1)) * (Math.PI * 0.5);
    return [width - r + Math.cos(ang) * r, height - r + Math.sin(ang) * r];
  }
  s -= arc;
  if (s <= wEdge) return [width - r - s, height];
  s -= wEdge;
  if (s <= arc) {
    const ang = Math.PI * 0.5 + (s / (arc || 1)) * (Math.PI * 0.5);
    return [r + Math.cos(ang) * r, height - r + Math.sin(ang) * r];
  }
  s -= arc;
  if (s <= hEdge) return [0, height - r - s];
  s -= hEdge;
  const ang = Math.PI + (s / (arc || 1)) * (Math.PI * 0.5);
  return [r + Math.cos(ang) * r, r + Math.sin(ang) * r];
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
      tempDither.push(bayer * 0.55 + h1 * 0.45);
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

function cometEnvelope(lag: number, tailLen: number, noseLen: number): number {
  if (lag <= tailLen) {
    return Math.pow(1 - lag / tailLen, 1.45);
  }
  if (lag >= 1 - noseLen) {
    return Math.pow(1 - (1 - lag) / noseLen, 1.8);
  }
  return 0;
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
    let simTime = 0.65;
    let hoverBoost = hoveredRef.current ? 1.22 : 1.0;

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

      const targetBoost = hoveredRef.current ? 1.22 : 1.0;
      hoverBoost += (targetBoost - hoverBoost) * 0.16;

      const headU = fract(t * ORBIT_SPEED);
      const echoU = fract(headU + 0.5);
      const r = Math.min(borderRadius, width * 0.5, height * 0.5);

      // Single soft radial gradient at comet head (no ctx.shadowBlur)
      const [hx, hy] = pointAtPerimeterU(headU, width, height, r);
      const glowRadius = 38 * hoverBoost;
      const headGlow = ctx.createRadialGradient(hx, hy, 0, hx, hy, glowRadius);
      headGlow.addColorStop(
        0,
        `rgba(34, 211, 238, ${(0.22 * hoverBoost).toFixed(3)})`
      );
      headGlow.addColorStop(0.45, "rgba(45, 212, 191, 0.07)");
      headGlow.addColorStop(1, "rgba(6, 8, 10, 0)");
      ctx.fillStyle = headGlow;
      ctx.fillRect(
        hx - glowRadius,
        hy - glowRadius,
        glowRadius * 2,
        glowRadius * 2
      );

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
        const lagPrimary = fract(headU - u);
        const primaryEnergy = cometEnvelope(
          lagPrimary,
          PRIMARY_TAIL,
          PRIMARY_NOSE
        );

        const lagEcho = fract(echoU - u);
        const echoEnergy =
          cometEnvelope(lagEcho, ECHO_TAIL, ECHO_NOSE) * 0.22;

        const arcEnergy = Math.max(primaryEnergy, echoEnergy);
        if (arcEnergy <= 0.01) continue;

        const d = ds[i];
        const depthFactor = Math.pow(1 - d / PERIMETER_BAND, 1.55);
        const flicker = 0.86 + 0.14 * Math.sin(t * 4.5 + twinklePhases[i]);
        const signal = arcEnergy * depthFactor * flicker * hoverBoost;

        const cutoff = ditherThresholds[i] * (0.28 + (d / PERIMETER_BAND) * 0.62);
        if (signal <= cutoff) continue;

        let color: string;
        if (d <= 4 && primaryEnergy > 0.58) {
          color = primaryEnergy > 0.82 ? COLOR_WHITE : COLOR_ICE;
        } else if (d <= 12) {
          color = colorRolls[i] < 0.64 ? COLOR_CYAN : COLOR_TEAL;
        } else {
          color = COLOR_SKY;
        }

        ctx.fillStyle = color;
        ctx.globalAlpha = Math.min(0.96, Math.max(0.14, signal * 1.18));
        ctx.fillRect(xs[i], ys[i], PIXEL_SIZE, PIXEL_SIZE);
      }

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
        drawFrame(0.65);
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
    drawFrame(0.65);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncSize();
            drawFrame(reducedMotion ? 0.65 : simTime);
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
      className="pointer-events-none absolute inset-0 z-[1] block h-full w-full rounded-[18px]"
    />
  );
}