"use client";

import React, { useEffect, useRef } from "react";

interface MagneticProps {
  children: React.ReactNode;
  maxOffset?: number;
  className?: string;
}

export default function Magnetic({
  children,
  maxOffset = 5,
  className = "",
}: MagneticProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const enabledRef = useRef(false);
  const rafIdRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const finePointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncEnabled = () => {
      enabledRef.current = finePointer.matches && !reducedMotion.matches;
      if (!enabledRef.current && elRef.current) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
        elRef.current.style.transition = "";
        elRef.current.style.transform = "translate3d(0, 0, 0)";
      }
    };

    syncEnabled();
    finePointer.addEventListener("change", syncEnabled);
    reducedMotion.addEventListener("change", syncEnabled);

    return () => {
      finePointer.removeEventListener("change", syncEnabled);
      reducedMotion.removeEventListener("change", syncEnabled);
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = 0;
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabledRef.current) return;
    pointerRef.current.x = e.clientX;
    pointerRef.current.y = e.clientY;

    if (rafIdRef.current !== 0) return;

    rafIdRef.current = window.requestAnimationFrame(() => {
      rafIdRef.current = 0;
      const el = elRef.current;
      if (!el || !enabledRef.current) return;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const relX =
        (pointerRef.current.x - (rect.left + rect.width / 2)) / (rect.width / 2);
      const relY =
        (pointerRef.current.y - (rect.top + rect.height / 2)) / (rect.height / 2);

      const nx = Math.max(-1, Math.min(1, relX));
      const ny = Math.max(-1, Math.min(1, relY));

      const tx = nx * maxOffset;
      const ty = ny * maxOffset;

      el.style.transition = "transform 110ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
    });
  };

  const handlePointerLeave = () => {
    window.cancelAnimationFrame(rafIdRef.current);
    rafIdRef.current = 0;
    const el = elRef.current;
    if (!el) return;
    el.style.transition = "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)";
    el.style.transform = "translate3d(0, 0, 0)";
  };

  return (
    <div
      ref={elRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`inline-flex will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}