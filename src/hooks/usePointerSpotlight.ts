'use client';

import { useCallback, useEffect, useRef } from 'react';

export function usePointerSpotlight<T extends HTMLElement = HTMLElement>(
  selector?: string
) {
  const enabledRef = useRef(false);
  const frameRef = useRef(0);
  const activeTargetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const pointerMedia = window.matchMedia('(pointer: fine)');
    const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

    const sync = () => {
      enabledRef.current = pointerMedia.matches && !motionMedia.matches;
    };

    sync();
    pointerMedia.addEventListener('change', sync);
    motionMedia.addEventListener('change', sync);

    return () => {
      pointerMedia.removeEventListener('change', sync);
      motionMedia.removeEventListener('change', sync);
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }
    };
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<T>) => {
      if (!enabledRef.current) return;

      const target = selector
        ? ((e.target as HTMLElement | null)?.closest(selector) as HTMLElement | null)
        : e.currentTarget;

      if (!target) return;

      const clientX = e.clientX;
      const clientY = e.clientY;
      activeTargetRef.current = target;

      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }

      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0;
        const el = activeTargetRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${clientX - rect.left}px`);
        el.style.setProperty('--my', `${clientY - rect.top}px`);
      });
    },
    [selector]
  );

  const onPointerLeave = useCallback(() => {
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    activeTargetRef.current = null;
  }, []);

  return { onPointerMove, onPointerLeave };
}
