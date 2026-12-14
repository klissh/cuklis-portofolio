"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { isSafeHttpUrl } from "@/utils/urlValidation";
import { usePointerSpotlight } from "@/hooks/usePointerSpotlight";
import { normalizeTechStack, type Project } from "@/types/portfolio";

interface ProjectCardProps {
  project: Project;
  index?: number;
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

const ProjectCard: React.FC<ProjectCardProps> = React.memo(
  ({ project, index = 0 }) => {
    const hasSafeLiveLink = isSafeHttpUrl(project.link);
    const hasSafeRepoLink = !project.is_private && isSafeHttpUrl(project.repo_url);
    const hasImage = Boolean(project.image && project.image.trim());
    const techStack = normalizeTechStack(project.tech_stack);
    const visibleTech = techStack.slice(0, 4);
    const remainingTechCount = Math.max(0, techStack.length - visibleTech.length);
    const indexLabel = String(index + 1).padStart(2, "0");

    const dialogRef = useRef<HTMLDialogElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [mediaMeta, setMediaMeta] = useState<{
      isPortrait: boolean;
      displayRatio: number;
      isTallClipped: boolean;
      loaded: boolean;
    }>({
      isPortrait: false,
      displayRatio: 1.6,
      isTallClipped: false,
      loaded: false,
    });
    const spotlight = usePointerSpotlight<HTMLElement>();

    const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { naturalWidth, naturalHeight } = e.currentTarget;
      if (naturalWidth <= 0 || naturalHeight <= 0) return;

      const rawRatio = naturalWidth / naturalHeight;
      const isPortrait = naturalHeight > naturalWidth * 1.05;

      if (isPortrait) {
        setMediaMeta({
          isPortrait: true,
          displayRatio: Math.min(Math.max(rawRatio, 0.44), 0.85),
          isTallClipped: rawRatio < 0.44,
          loaded: true,
        });
      } else {
        setMediaMeta({
          isPortrait: false,
          displayRatio: Math.min(Math.max(rawRatio, 0.95), 2.1),
          isTallClipped: false,
          loaded: true,
        });
      }
    };

    const ratioStr = Number(mediaMeta.displayRatio.toFixed(4));

    const openDialog = () => {
      if (!dialogRef.current) return;
      setIsOpen(true);
      if (!dialogRef.current.open) {
        dialogRef.current.showModal();
      }
    };

    const closeDialog = () => {
      if (dialogRef.current?.open) {
        dialogRef.current.close();
      }
      setIsOpen(false);
    };

    return (
      <>
        <article
          onPointerMove={spotlight.onPointerMove}
          onPointerLeave={spotlight.onPointerLeave}
          className="spotlight-card group flex flex-col h-full rounded-2xl border border-white/10 bg-[#0b0f14]/90 hover:border-cyan-400/40 hover:bg-white/[0.05] overflow-hidden transition-colors"
        >
          {/* Header Strip */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 text-[11px] font-mono tracking-wider text-zinc-400">
            <span className="text-cyan-400 font-semibold">{indexLabel}</span>
            <span className="truncate rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[10px] uppercase text-zinc-300">
              {project.category?.trim() || "PROJECT"}
            </span>
          </div>

          {/* Adaptive Framed Showcase Stage */}
          <div className="project-stage-dots relative aspect-[16/10] w-full overflow-hidden border-b border-white/[0.06] p-3 sm:p-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(34,211,238,0.09),transparent_72%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0b0f14]/50 to-transparent"
            />

            {hasImage ? (
              <button
                type="button"
                onClick={openDialog}
                aria-label={`Open case study for ${project.title}`}
                className="group/thumb relative z-10 flex h-full w-full items-center justify-center text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400"
              >
                <div className="relative z-10 flex h-full w-full items-center justify-center [container-type:size]">
                  {mediaMeta.isPortrait ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute h-36 w-36 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.18)_0%,rgba(34,211,238,0.04)_50%,transparent_72%)]"
                      />
                      <div
                        style={{
                          width: `min(100cqw, calc(100cqh * ${ratioStr}))`,
                          height: `min(100cqh, calc(100cqw / ${ratioStr}))`,
                        }}
                        className="relative mx-auto overflow-hidden rounded-[18px] border-2 border-white/20 bg-[#0c1118] p-[3px] shadow-[0_16px_36px_-6px_rgba(0,0,0,0.9)] transition-[transform,border-color] duration-300 ease-out motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:scale-[1.02] group-hover:border-cyan-400/40 will-change-transform"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-20 h-1 w-7 rounded-full bg-black/75 ring-1 ring-white/15"
                        />
                        <div className="relative h-full w-full overflow-hidden rounded-[13px] bg-[#06080a]">
                          <Image
                            src={project.image}
                            alt={project.title}
                            fill
                            sizes="(max-width: 640px) 60vw, 240px"
                            onLoad={handleImageLoad}
                            className={`transition-opacity duration-200 ${
                              mediaMeta.loaded ? "opacity-100" : "opacity-0"
                            } ${
                              mediaMeta.isTallClipped
                                ? "object-cover object-top"
                                : "object-contain object-center"
                            }`}
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div
                      style={{
                        width: `min(100cqw, calc((100cqh - 14px) * ${ratioStr}))`,
                        height: `calc(min(calc(100cqh - 14px), calc(100cqw / ${ratioStr})) + 14px)`,
                      }}
                      className="relative mx-auto flex flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0c1118] ring-1 ring-white/[0.04] shadow-[0_14px_32px_-8px_rgba(0,0,0,0.85)] transition-[transform,border-color] duration-300 ease-out motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:scale-[1.02] group-hover:border-cyan-400/40 will-change-transform"
                    >
                      <div
                        aria-hidden="true"
                        className="flex h-3.5 shrink-0 items-center gap-1 border-b border-white/[0.06] bg-white/[0.04] px-2"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                        <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                        <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                      </div>
                      <div className="relative min-h-0 flex-1 w-full bg-[#06080a]">
                        <Image
                          src={project.image}
                          alt={project.title}
                          fill
                          sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 30vw"
                          onLoad={handleImageLoad}
                          className={`object-contain object-center transition-opacity duration-200 ${
                            mediaMeta.loaded ? "opacity-100" : "opacity-0"
                          }`}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 z-20 rounded-full border border-white/20 bg-[#06080a]/85 px-3 py-1 text-[11px] font-mono text-zinc-100 opacity-0 group-hover/thumb:opacity-100 group-focus-visible/thumb:opacity-100 transition-opacity"
                >
                  Case Study
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openDialog}
                className="relative z-10 flex h-full w-full items-center justify-center text-xs text-zinc-500 hover:text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400"
              >
                Open Case Study
              </button>
            )}
          </div>

          {/* Card Content */}
          <div className="flex flex-1 flex-col justify-between p-5 gap-4">
            <div>
              <h3 className="text-lg font-semibold text-white group-hover:text-cyan-300 transition-colors leading-snug">
                {project.title}
              </h3>

              {project.role && (
                <p className="mt-1 font-mono text-xs text-cyan-400/90">
                  {project.role}
                </p>
              )}

              {project.description && (
                <p className="mt-2.5 text-sm text-zinc-400 line-clamp-3 leading-relaxed">
                  {project.description}
                </p>
              )}

              {visibleTech.length > 0 && (
                <ul
                  aria-label={`${project.title} tech stack`}
                  className="mt-3.5 flex flex-wrap gap-1.5"
                >
                  {visibleTech.map((tech) => (
                    <li
                      key={tech}
                      className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-zinc-300"
                    >
                      {tech}
                    </li>
                  ))}
                  {remainingTechCount > 0 && (
                    <li className="rounded-md border border-cyan-400/25 bg-cyan-400/10 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                      +{remainingTechCount}
                    </li>
                  )}
                </ul>
              )}
            </div>

            {/* Card Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-3.5">
              <button
                type="button"
                onClick={openDialog}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] hover:border-cyan-400/40 min-h-[40px] px-4 py-2 text-xs font-medium text-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Case Study
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {project.is_private ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1 font-mono text-[11px] text-amber-300">
                    <LockIcon />
                    <span>Private · Internal</span>
                  </span>
                ) : (
                  <>
                    {hasSafeRepoLink && project.repo_url && (
                      <a
                        href={project.repo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-full border border-white/15 bg-white/[0.03] hover:bg-white/[0.09] min-h-[40px] px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        Code
                      </a>
                    )}
                    {hasSafeLiveLink && (
                      <a
                        href={project.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        Live <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </article>

        {/* Native Case-Study Modal <dialog> */}
        <dialog
          ref={dialogRef}
          onClose={() => setIsOpen(false)}
          onClick={(e) => {
            if (e.target === dialogRef.current) {
              closeDialog();
            }
          }}
          aria-labelledby={`project-dialog-title-${project.id}`}
          className="cert-dialog m-auto w-[calc(100vw-1.5rem)] max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0f14] p-0 text-zinc-100 shadow-2xl"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0b0f14] px-5 py-3.5">
            <div className="flex items-center gap-2.5 font-mono text-xs">
              <span className="text-cyan-400">{indexLabel} · CASE STUDY</span>
              {project.category && (
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] uppercase text-zinc-300">
                  {project.category}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={closeDialog}
              className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] min-h-[40px] px-3.5 py-1.5 font-mono text-xs text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Close (Esc)
            </button>
          </div>

          {isOpen && (
            <div className="p-5 sm:p-7 space-y-6">
              {hasImage && (
                <div className="project-stage-dots relative h-[42vh] sm:h-[52vh] w-full overflow-hidden rounded-xl border border-white/10 p-4 sm:p-5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgba(34,211,238,0.09),transparent_72%)]"
                  />

                  <div className="relative z-10 flex h-full w-full items-center justify-center [container-type:size]">
                    {mediaMeta.isPortrait ? (
                      <div
                        style={{
                          width: `min(100cqw, calc(100cqh * ${ratioStr}))`,
                          height: `min(100cqh, calc(100cqw / ${ratioStr}))`,
                        }}
                        className="relative mx-auto overflow-hidden rounded-[20px] border-2 border-white/20 bg-[#0c1118] p-[4px] shadow-[0_20px_44px_-8px_rgba(0,0,0,0.92)]"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 h-1 w-8 rounded-full bg-black/75 ring-1 ring-white/15"
                        />
                        <div className="relative h-full w-full overflow-hidden rounded-[15px] bg-[#06080a]">
                          <Image
                            src={project.image}
                            alt={`${project.title} preview`}
                            fill
                            sizes="(max-width: 768px) 92vw, 820px"
                            onLoad={handleImageLoad}
                            className="object-contain object-center"
                          />
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          width: `min(100cqw, calc((100cqh - 16px) * ${ratioStr}))`,
                          height: `calc(min(calc(100cqh - 16px), calc(100cqw / ${ratioStr})) + 16px)`,
                        }}
                        className="relative mx-auto flex flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0c1118] ring-1 ring-white/[0.04] shadow-[0_20px_44px_-8px_rgba(0,0,0,0.9)]"
                      >
                        <div
                          aria-hidden="true"
                          className="flex h-4 shrink-0 items-center gap-1.5 border-b border-white/[0.06] bg-white/[0.04] px-2.5"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                          <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                          <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                        </div>
                        <div className="relative min-h-0 flex-1 w-full bg-[#06080a]">
                          <Image
                            src={project.image}
                            alt={`${project.title} preview`}
                            fill
                            sizes="(max-width: 768px) 92vw, 820px"
                            onLoad={handleImageLoad}
                            className="object-contain object-center"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <h4
                    id={`project-dialog-title-${project.id}`}
                    className="text-2xl sm:text-3xl font-bold text-white"
                  >
                    {project.title}
                  </h4>
                  {project.role && (
                    <p className="mt-1.5 font-mono text-xs sm:text-sm text-cyan-400">
                      Role: {project.role}
                    </p>
                  )}
                </div>

                {project.description && (
                  <div className="space-y-1.5">
                    <h5 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                      Overview
                    </h5>
                    <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                      {project.description}
                    </p>
                  </div>
                )}

                {project.impact && (
                  <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/[0.05] p-4 space-y-1.5">
                    <h5 className="font-mono text-xs uppercase tracking-wider text-cyan-300">
                      Impact &amp; Outcomes
                    </h5>
                    <p className="text-sm sm:text-base text-zinc-100 leading-relaxed">
                      {project.impact}
                    </p>
                  </div>
                )}

                {techStack.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                      Tech Stack
                    </h5>
                    <ul className="flex flex-wrap gap-2">
                      {techStack.map((tech) => (
                        <li
                          key={tech}
                          className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-xs text-zinc-200"
                        >
                          {tech}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                <div className="flex flex-wrap items-center gap-3">
                  {project.is_private ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-4 py-2 font-mono text-xs text-amber-300">
                      <LockIcon />
                      <span>Private · Internal System</span>
                    </span>
                  ) : (
                    <>
                      {hasSafeLiveLink && (
                        <a
                          href={project.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-cyan-400 hover:bg-cyan-300 px-5 py-2 text-sm font-semibold text-zinc-950 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                        >
                          Live <span aria-hidden="true">↗</span>
                        </a>
                      )}
                      {hasSafeRepoLink && project.repo_url && (
                        <a
                          href={project.repo_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.04] hover:bg-white/[0.1] px-5 py-2 text-sm font-medium text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                        >
                          Code <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={closeDialog}
                  className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] min-h-[40px] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </dialog>
      </>
    );
  }
);

ProjectCard.displayName = "ProjectCard";

export default ProjectCard;