'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import Image from 'next/image';
import type { Experience } from '@/types/portfolio';
import { isSafeHttpUrl } from '@/utils/urlValidation';

interface ExperienceTimelineProps {
  experiences: Experience[];
}

function formatYearMonth(dateStr?: string): string {
  if (!dateStr) return '';
  const [year, month] = dateStr.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return dateStr;
  return new Date(year, month - 1, 1).toLocaleString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

const ExperienceTimeline: React.FC<ExperienceTimelineProps> = ({ experiences }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerHeight, setContainerHeight] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateHeight = () => setContainerHeight(el.offsetHeight);
    updateHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [experiences.length]);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const scaleY = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.01,
  });

  const dotY = useTransform(scaleY, [0, 1], [0, containerHeight]);

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-5xl mx-auto overflow-x-clip py-12 md:py-16 px-4 sm:px-6 lg:px-8 mt-6"
    >
      {/* Vertical Timeline Rail (left-aligned on mobile, centered on desktop) */}
      <motion.div
        aria-hidden="true"
        className="absolute left-4 md:left-1/2 top-0 bottom-0 w-1 bg-gradient-to-b from-cyan-400 via-cyan-600 to-cyan-900 -translate-x-1/2"
        style={{ scaleY, transformOrigin: 'top' }}
      />

      {/* Glowing Dot (GPU-composited translateY) */}
      <motion.div
        aria-hidden="true"
        className="absolute left-4 md:left-1/2 top-0 w-4 h-4 rounded-full bg-cyan-400 shadow-[0_0_15px_5px_rgba(34,211,238,0.45)] -translate-x-1/2 will-change-transform"
        style={{ y: dotY }}
      />

      <div className="relative space-y-12 md:space-y-20 pl-10 md:pl-0">
        {experiences.map((exp, index) => {
          const hasSafeLink = isSafeHttpUrl(exp.link);
          const startFormatted = formatYearMonth(exp.date_start);
          const endFormatted = exp.date_end ? formatYearMonth(exp.date_end) : 'Present';
          const dateRangeText = startFormatted
            ? `${startFormatted} – ${endFormatted}`
            : endFormatted;

          const isEven = index % 2 === 0;
          const logoAndImage =
            typeof exp.image === 'string' &&
            exp.image.trim() &&
            !/\/\/experience-images\//.test(exp.image) ? (
              <div className="mt-3 inline-flex items-center justify-center h-12 sm:h-14 w-auto max-w-[180px] rounded-xl bg-white/95 px-3 py-2 border border-white/15 shadow-sm overflow-hidden">
                <Image
                  src={exp.image}
                  alt={exp.company ? `${exp.company} logo` : 'Experience logo'}
                  className="h-full w-auto max-w-full object-contain"
                  width={160}
                  height={56}
                />
              </div>
            ) : null;

          const headerContent = (
            <>
              <h3 className="text-xl md:text-2xl font-bold text-white leading-snug inline-flex items-center gap-1.5">
                <span>{exp.title}</span>
                {hasSafeLink && (
                  <span
                    aria-hidden="true"
                    className="text-cyan-400 text-base transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  >
                    ↗
                  </span>
                )}
              </h3>
              {exp.company && (
                <span className="text-base md:text-lg text-cyan-400 mt-1 block font-medium">
                  {exp.company}
                </span>
              )}
              <span className="text-sm font-medium tracking-wide text-zinc-400 mt-1 block">
                {dateRangeText}
              </span>
            </>
          );

          return (
            <div
              key={exp.id}
              className="relative grid grid-cols-1 md:grid-cols-2 items-start gap-5 md:gap-x-10 lg:gap-x-16 rounded-2xl border border-white/10 bg-white/[0.03] md:border-transparent md:bg-transparent p-5 md:p-0"
            >
              {/* Side 1: Title, Company, Dates, Logo */}
              <div
                className={`flex flex-col min-w-0 break-words ${
                  isEven ? 'md:items-end md:text-right md:order-1' : 'md:items-start md:text-left md:order-2'
                }`}
              >
                {hasSafeLink ? (
                  <a
                    href={exp.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex flex-col rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 hover:text-cyan-200 transition-colors"
                  >
                    {headerContent}
                  </a>
                ) : (
                  <div>{headerContent}</div>
                )}
                {logoAndImage}
              </div>

              {/* Side 2: Description */}
              <div
                className={`min-w-0 break-words text-sm md:text-base text-zinc-300 leading-relaxed ${
                  !isEven ? 'md:text-right md:order-1' : 'text-left md:order-2'
                }`}
              >
                <p>{exp.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ExperienceTimeline;
