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
  edgeFactors: Float32Array;
  angles: Float32Array;
  ditherThresholds: Float32Array;
  sparklePhases: Float32Array;
  sparkleSpeeds: Float32Array;
  colorIndices: Uint8Array;
}

const CELL_STEP = 4;
const PIXEL_SIZE = 2.25;
const PERIMETER_BAND = 22;
const TARGET_FRAME_MS = 1000 / 28;

const PALETTE = ["#22d3ee", "#2dd4bf", "#38bdf8", "#e0f2fe"] as const;

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const;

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
  const tempEdge: number[] = [];
  const tempAngle: number[] = [];
  const tempDither: number[] = [];
  const tempPhase: number[] = [];
  const tempSpeed: number[] = [];
  const tempColor: number[] = [];

  for (let row = 0; row < rows; row += 1) {
    const y = row * CELL_STEP + offset;
    const cy = row * CELL_STEP + CELL_STEP * 0.5;
    const py = cy - hh;

    // Fast coarse row check: skip interior rows away from top/bottom band only if also inside left/right band
    const nearTopOrBottom = cy <= PERIMETER_BAND + r || cy >= height - PERIMETER_BAND - r;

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
      const edgeNorm = 1 - distFromEdge / PERIMETER_BAND;
      const edgeFactor = Math.pow(edgeNorm, 1.85);
      const bayer = BAYER_4X4[(row & 3) * 4 + (col & 3)] / 16;
      const h1 = hash2D(col, row);
      const h2 = hash2D(col + 37, row + 91);
      const ditherThreshold = bayer * 0.45 + h1 * 0.55;

      const colorRoll = h2;
      const colorIdx = colorRoll < 0.54 ? 0 : colorRoll < 0.8 ? 1 : 2;

      tempX.push(x);
      tempY.push(y);
      tempEdge.push(edgeFactor);
      tempAngle.push(Math.atan2(py, px));
      tempDither.push(ditherThreshold);
      tempPhase.push(h1 * Math.PI * 2);
      tempSpeed.push(1.1 + h2 * 1.9);
      tempColor.push(colorIdx);
    }
  }

  return {
    count: tempX.length,
    xs: Float32Array.from(tempX),
    ys: Float32Array.from(tempY),
    edgeFactors: Float32Array.from(tempEdge),
    angles: Float32Array.from(tempAngle),
    ditherThresholds: Float32Array.from(tempDither),
    sparklePhases: Float32Array.from(tempPhase),
    sparkleSpeeds: Float32Array.from(tempSpeed),
    colorIndices: Uint8Array.from(tempColor),
  };
}

function angularPulse(angle: number, target: number, sharpness: number): number {
  const cosDiff = Math.cos(angle - target);
  return Math.pow(Math.max(0, 0.5 + 0.5 * cosDiff), sharpness);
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
    let simTime = 1.2;
    let hoverIntensity = hoveredRef.current ? 1.32 : 1.0;

    let buffers: PerimeterBuffers = {
      count: 0,
      xs: new Float32Array(0),
      ys: new Float32Array(0),
      edgeFactors: new Float32Array(0),
      angles: new Float32Array(0),
      ditherThresholds: new Float32Array(0),
      sparklePhases: new Float32Array(0),
      sparkleSpeeds: new Float32Array(0),
      colorIndices: new Uint8Array(0),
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

      const targetHover = hoveredRef.current ? 1.32 : 1.0;
      hoverIntensity += (targetHover - hoverIntensity) * 0.16;

      const wave1 = t * 0.55;
      const wave2 = -t * 0.38 + 2.1;
      const wave3 = t * 0.24 + 4.3;

      const {
        count,
        xs,
        ys,
        edgeFactors,
        angles,
        ditherThresholds,
        sparklePhases,
        sparkleSpeeds,
        colorIndices,
      } = buffers;

      for (let i = 0; i < count; i += 1) {
        const angle = angles[i];
        const edge = edgeFactors[i];
        const threshold = ditherThresholds[i];

        const p1 = angularPulse(angle, wave1, 3.2);
        const p2 = angularPulse(angle, wave2, 2.6);
        const p3 = angularPulse(angle, wave3, 2.2);
        const waveEnergy = 0.28 + p1 * 0.55 + p2 * 0.38 + p3 * 0.26;

        const sparkle =
          0.58 + 0.42 * Math.sin(t * sparkleSpeeds[i] + sparklePhases[i]);

        const density =
          edge * waveEnergy * (0.78 + 0.22 * sparkle) * hoverIntensity;

        if (density <= threshold * 0.88) continue;

        const isIceCrest = edge > 0.72 && density > 0.9;
        ctx.fillStyle = PALETTE[isIceCrest ? 3 : colorIndices[i]];
        ctx.globalAlpha = Math.min(
          0.95,
          Math.max(0.12, (density - threshold * 0.52) * 1.15)
        );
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
        hoverIntensity = 1.0;
        drawFrame(1.2);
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
    drawFrame(1.2);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            syncSize();
            drawFrame(reducedMotion ? 1.2 : simTime);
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