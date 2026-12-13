"use client";

import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";

import BlurText from "@/blocks/TextAnimations/BlurText/BlurText";
import TiltedCard from "@/blocks/Components/TiltedCard/TiltedCard";
import PerspectiveGridBg from "@/components/PerspectiveGridBg";
import TrueFocus from "@/components/TrueFocus";
import ExperienceTimeline from "@/components/ExperienceTimeline";
import ProjectCard from "@/components/ProjectCard";
import CertificateCard from "@/components/CertificateCard";
import TechStackSection from "@/components/TechStackSection";
import ContactModal from "@/components/ContactModal";
import Magnetic from "@/components/Magnetic";
import ScrollStatement from "@/components/ScrollStatement";
import {
  INTRO_REVEAL_EVENT,
  INTRO_SESSION_KEY,
} from "@/components/IntroLoader";
import type { PortfolioData } from "@/lib/portfolioData";
import { isSafeHttpUrl } from "@/utils/urlValidation";

const CONTACT_EMAIL = "muhammad.muhibuddin.mukhlish@gmail.com";
const GITHUB_URL = "https://github.com/klissh";
const LINKEDIN_URL = "https://www.linkedin.com/in/muhammad-muhibuddin-mukhlish/";
const DEFAULT_ROLES = [
  "Software Developer",
  "AI/ML Engineer",
  "Full-Stack Developer",
  "Mobile Developer",
  "Data Scientist",
];
const MARQUEE_ITEMS = Array.from({ length: 16 }, () => "SCROLL-DOWN •");

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function HomeClient({
  profile,
  titles,
  skills,
  experiences,
  projects,
  certificates,
}: PortfolioData) {
  const [selectedProjectCategory, setSelectedProjectCategory] = useState<string>("All");
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [showAllCertificates, setShowAllCertificates] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [heroStage, setHeroStage] = useState<"visible" | "waiting" | "revealed">(
    "visible"
  );

  useIsomorphicLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    try {
      if (sessionStorage.getItem(INTRO_SESSION_KEY) === "1") {
        return;
      }
    } catch {
      return;
    }

    if (window.__cuklisIntroStatus !== "showing") {
      return;
    }

    setHeroStage("waiting");

    const reveal = () => {
      setHeroStage("revealed");
    };

    window.addEventListener(INTRO_REVEAL_EVENT, reveal, { once: true });
    const failsafeTimer = window.setTimeout(reveal, 2200);

    return () => {
      window.removeEventListener(INTRO_REVEAL_EVENT, reveal);
      window.clearTimeout(failsafeTimer);
    };
  }, []);

  useEffect(() => {
    if (!copiedEmail) return;
    const timer = window.setTimeout(() => setCopiedEmail(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedEmail]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`;
    }
  };

  const hasSafeCvUrl = isSafeHttpUrl(profile?.cv_url);
  const heroRoles = titles.length > 0 ? titles : DEFAULT_ROLES;

  const projectCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of projects) {
      const cat = p.category?.trim();
      if (cat) {
        counts.set(cat, (counts.get(cat) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [projects]);

  const hasProjectFilters = projectCategories.length >= 2;
  const activeProjectCategory =
    hasProjectFilters &&
    projectCategories.some((c) => c.name === selectedProjectCategory)
      ? selectedProjectCategory
      : "All";

  const filteredProjects = useMemo(() => {
    if (!hasProjectFilters || activeProjectCategory === "All") return projects;
    return projects.filter((p) => p.category?.trim() === activeProjectCategory);
  }, [projects, hasProjectFilters, activeProjectCategory]);

  const shouldShowProjectsButton = filteredProjects.length > 9;
  const shouldShowCertificatesButton = certificates.length > 9;

  const displayedProjects = showAllProjects
    ? filteredProjects
    : filteredProjects.slice(0, 9);
  const displayedCertificates = showAllCertificates
    ? certificates
    : certificates.slice(0, 9);

  const heroEntranceClass =
    heroStage === "waiting"
      ? "opacity-0 translate-y-4"
      : heroStage === "revealed"
      ? "opacity-100 translate-y-0 transition-[transform,opacity] duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
      : "opacity-100 translate-y-0";

  const heroDelay = (ms: number) =>
    heroStage === "revealed" ? { transitionDelay: `${ms}ms` } : undefined;

  return (
    <>
      <main
        id="main-content"
        className="flex-grow flex flex-col items-center relative w-full"
      >
        {/* Hero Section */}
        <section
          id="home"
          className="relative w-full min-h-[calc(100svh-5rem)] flex flex-col justify-between items-center text-center gap-6 pt-8 pb-6 scroll-mt-24 overflow-x-clip"
        >
          <PerspectiveGridBg />

          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none h-2"
          />

          <div className="relative z-10 flex flex-1 flex-col items-center justify-center w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <h1
              className={`text-center font-extrabold tracking-tight leading-tight text-white max-w-full break-words ${heroEntranceClass}`}
              style={{
                fontSize: "clamp(1.85rem, 4.6vw, 4.5rem)",
                ...(heroStage === "revealed" ? { transitionDelay: "40ms" } : {}),
              }}
            >
              {profile?.name || "Muhammad Muhibuddin Mukhlish"}
            </h1>

            <div
              className={`w-full flex justify-center ${heroEntranceClass}`}
              style={heroDelay(130)}
            >
              <TrueFocus items={heroRoles} />
            </div>

            <div
              className={`mt-8 flex flex-wrap items-center justify-center gap-3 ${heroEntranceClass}`}
              style={heroDelay(220)}
            >
              <Magnetic>
                <a
                  href="#projects"
                  className="inline-flex items-center justify-center min-h-[44px] rounded-full border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 px-6 py-2.5 text-xs sm:text-sm font-medium text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  View Projects
                </a>
              </Magnetic>

              {hasSafeCvUrl && profile?.cv_url && (
                <Magnetic>
                  <a
                    href={profile.cv_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-full border border-white/15 bg-white/[0.03] hover:bg-white/[0.08] hover:border-white/30 px-6 py-2.5 text-xs sm:text-sm font-medium text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    Download CV <span aria-hidden="true">↗</span>
                  </a>
                </Magnetic>
              )}
            </div>
          </div>

          {/* Full-Bleed Edge-to-Edge Dual Opposite-Direction Marquee */}
          <a
            href="#about"
            aria-label="Scroll down to About section"
            className={`group relative z-10 w-full block overflow-hidden py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${heroEntranceClass}`}
            style={heroDelay(310)}
          >
            <div className="flex flex-col gap-1.5 select-none font-mono text-xs sm:text-sm md:text-base font-bold tracking-[0.2em] text-cyan-300/85 group-hover:text-cyan-200 transition-colors">
              <div className="flex w-max marquee-track-ltr">
                <span className="flex shrink-0 items-center gap-6 pr-6">
                  {MARQUEE_ITEMS.map((label, idx) => (
                    <span key={`ltr-a-${idx}`}>{label}</span>
                  ))}
                </span>
                <span
                  aria-hidden="true"
                  className="flex shrink-0 items-center gap-6 pr-6"
                >
                  {MARQUEE_ITEMS.map((label, idx) => (
                    <span key={`ltr-b-${idx}`}>{label}</span>
                  ))}
                </span>
              </div>

              <div className="flex w-max marquee-track-rtl">
                <span className="flex shrink-0 items-center gap-6 pr-6">
                  {MARQUEE_ITEMS.map((label, idx) => (
                    <span key={`rtl-a-${idx}`}>{label}</span>
                  ))}
                </span>
                <span
                  aria-hidden="true"
                  className="flex shrink-0 items-center gap-6 pr-6"
                >
                  {MARQUEE_ITEMS.map((label, idx) => (
                    <span key={`rtl-b-${idx}`}>{label}</span>
                  ))}
                </span>
              </div>
            </div>
          </a>
        </section>

        <ScrollStatement text={profile?.bio} />

        {/* About Me Section */}
        <section
          id="about"
          className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 scroll-mt-24"
        >
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-white/10 pb-6 mb-10 min-w-0">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-cyan-400 mb-2">
                01 / ABOUT
              </p>
              <BlurText
                as="h2"
                text="About Me"
                delay={60}
                animateBy="words"
                direction="top"
                className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight"
              />
            </div>
            <p className="max-w-md text-sm sm:text-base text-zinc-400">
              Background, engineering focus, and the systems I build end-to-end.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 items-center">
            <div className="md:col-span-7 space-y-6 text-left">
              {profile?.description && (
                <p className="text-zinc-300 text-base leading-relaxed text-left">
                  {profile.description}
                </p>
              )}

              {hasSafeCvUrl && profile?.cv_url && (
                <div className="pt-2">
                  <a
                    href={profile.cv_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-300 font-semibold px-5 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <span>Download CV</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                </div>
              )}
            </div>

            <div className="md:col-span-5 flex justify-center md:justify-end">
              {profile?.photo_url ? (
                <TiltedCard
                  imageSrc={profile.photo_url}
                  altText={profile.name || "Profile photo"}
                  captionText={undefined}
                  className="w-full max-w-[280px] sm:max-w-[320px] lg:max-w-[380px] aspect-[4/5]"
                  rotateAmplitude={10}
                  scaleOnHover={1.06}
                  showMobileWarning={false}
                  showTooltip={false}
                  displayOverlayContent={false}
                  priority
                  showPixelBorder
                />
              ) : (
                <div className="flex items-center justify-center rounded-[18px] border border-white/15 bg-white/[0.03] text-zinc-400 w-full max-w-[280px] sm:max-w-[320px] lg:max-w-[380px] aspect-[4/5]">
                  {profile?.name || "Portfolio"}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Tech Stack & Tools Section */}
        {skills.length > 0 && (
          <section
            id="stack"
            className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 scroll-mt-24"
          >
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-white/10 pb-6 mb-10 min-w-0">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-cyan-400 mb-2">
                  02 / TECH STACK
                </p>
                <BlurText
                  as="h2"
                  text="Tech Stack & Tools"
                  delay={60}
                  animateBy="words"
                  direction="top"
                  className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight"
                />
              </div>
              <div className="max-w-md md:text-right">
                <p className="font-mono text-xs text-cyan-400/90 mb-1">
                  {skills.length} Tools
                </p>
                <p className="text-sm sm:text-base text-zinc-400">
                  Core languages, frameworks, and AI/ML tooling across my stack.
                </p>
              </div>
            </div>

            <TechStackSection skills={skills} />
          </section>
        )}

        {/* Experience Section */}
        <section
          id="experience"
          className="w-full py-16 md:py-24 scroll-mt-24"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-white/10 pb-6 mb-10 min-w-0">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-cyan-400 mb-2">
                  03 / EXPERIENCE
                </p>
                <BlurText
                  as="h2"
                  text="Experience"
                  delay={60}
                  animateBy="words"
                  direction="top"
                  className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight"
                />
              </div>
              <div className="max-w-md md:text-right">
                <p className="font-mono text-xs text-cyan-400/90 mb-1">
                  {experiences.length} Roles
                </p>
                <p className="text-sm sm:text-base text-zinc-400">
                  Academic milestones, engineering roles, and applied research.
                </p>
              </div>
            </div>
          </div>
          <ExperienceTimeline experiences={experiences} />
        </section>

        {/* Projects Section */}
        <section
          id="projects"
          className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 scroll-mt-24"
        >
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-white/10 pb-6 mb-10 min-w-0">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-cyan-400 mb-2">
                04 / SELECTED PROJECTS
              </p>
              <BlurText
                as="h2"
                text="Projects"
                delay={60}
                animateBy="words"
                direction="top"
                className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight"
              />
            </div>
            <div className="max-w-md md:text-right">
              <p className="font-mono text-xs text-cyan-400/90 mb-1">
                {projects.length} Projects
              </p>
              <p className="text-sm sm:text-base text-zinc-400">
                Production web platforms, mobile apps, and applied Machine Learning builds.
              </p>
            </div>
          </div>

          {hasProjectFilters && (
            <div
              role="group"
              aria-label="Filter projects by category"
              className="mb-8 flex flex-wrap gap-2"
            >
              <button
                type="button"
                aria-pressed={activeProjectCategory === "All"}
                onClick={() => {
                  setSelectedProjectCategory("All");
                  setShowAllProjects(false);
                }}
                className={`inline-flex items-center gap-2 rounded-full border min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  activeProjectCategory === "All"
                    ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-300"
                    : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <span>All</span>
                <span className="font-mono text-[11px] opacity-80">
                  {projects.length}
                </span>
              </button>

              {projectCategories.map((cat) => {
                const isActive = activeProjectCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setSelectedProjectCategory(cat.name);
                      setShowAllProjects(false);
                    }}
                    className={`inline-flex items-center gap-2 rounded-full border min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isActive
                        ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-300"
                        : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <span>{cat.name}</span>
                    <span className="font-mono text-[11px] opacity-80">
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedProjects.map((project, index) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.35,
                  ease: "easeOut",
                  delay: Math.min(index * 0.04, 0.25),
                }}
              >
                <ProjectCard project={project} index={index} />
              </motion.div>
            ))}
          </div>

          {shouldShowProjectsButton && (
            <div className="flex justify-center mt-10">
              <button
                type="button"
                onClick={() => setShowAllProjects((prev) => !prev)}
                className="inline-flex items-center justify-center min-h-[44px] rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] hover:border-cyan-400/40 text-zinc-200 px-6 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {showAllProjects
                  ? "Show Less Projects"
                  : `Show All Projects (${filteredProjects.length})`}
              </button>
            </div>
          )}
        </section>

        {/* Certifications Section */}
        <section
          id="certificates"
          className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 scroll-mt-24"
        >
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-white/10 pb-6 mb-10 min-w-0">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-cyan-400 mb-2">
                05 / CERTIFICATIONS
              </p>
              <BlurText
                as="h2"
                text="Certifications"
                delay={60}
                animateBy="words"
                direction="top"
                className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight"
              />
            </div>
            <div className="max-w-md md:text-right">
              <p className="font-mono text-xs text-cyan-400/90 mb-1">
                {certificates.length} Credentials
              </p>
              <p className="text-sm sm:text-base text-zinc-400">
                Verified technical credentials and specialization programs.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedCertificates.map((certificate, index) => (
              <motion.div
                key={certificate.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.35,
                  ease: "easeOut",
                  delay: Math.min(index * 0.04, 0.25),
                }}
              >
                <CertificateCard
                  index={index}
                  certificate={{
                    id: certificate.id,
                    title: certificate.title,
                    imageSrc: certificate.image,
                    link: certificate.link,
                    issuer: certificate.issuer,
                    issuedYear: certificate.issued_year,
                    credentialId: certificate.credential_id,
                  }}
                />
              </motion.div>
            ))}
          </div>

          {shouldShowCertificatesButton && (
            <div className="flex justify-center mt-10">
              <button
                type="button"
                onClick={() => setShowAllCertificates((prev) => !prev)}
                className="inline-flex items-center justify-center min-h-[44px] rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] hover:border-cyan-400/40 text-zinc-200 px-6 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {showAllCertificates
                  ? "Show Less Certifications"
                  : `Show All Certifications (${certificates.length})`}
              </button>
            </div>
          )}
        </section>

        {/* Contact CTA Section */}
        <section
          id="contact"
          className="w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 text-center scroll-mt-24"
        >
          <div className="rounded-3xl border border-white/10 bg-[#0b0f14]/90 p-8 sm:p-12 shadow-xl shadow-black/40">
            <p className="font-mono text-xs uppercase tracking-widest text-cyan-400 mb-3">
              06 / CONTACT
            </p>
            <div className="flex justify-center">
              <BlurText
                as="h2"
                text="Let's Work Together"
                delay={60}
                animateBy="words"
                direction="top"
                className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight justify-center text-center"
              />
            </div>

            <p className="mt-4 text-zinc-300 text-base sm:text-lg max-w-xl mx-auto leading-relaxed">
              Open to software engineering, mobile development, and AI/ML
              engineering roles or project collaborations.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Magnetic>
                <button
                  type="button"
                  onClick={() => setContactModalOpen(true)}
                  className="inline-flex items-center justify-center min-h-[44px] bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-semibold px-6 py-3 rounded-full text-sm sm:text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  Send Email
                </button>
              </Magnetic>

              <button
                type="button"
                onClick={handleCopyEmail}
                aria-live="polite"
                className="inline-flex items-center justify-center min-h-[44px] border border-white/20 bg-white/[0.04] hover:bg-white/[0.1] hover:border-cyan-400/40 text-white font-medium px-6 py-3 rounded-full text-sm sm:text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {copiedEmail ? "Copied!" : "Copy Email"}
              </button>
            </div>

            <p className="mt-4 text-xs sm:text-sm text-zinc-400 select-all break-all">
              {CONTACT_EMAIL}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-5 text-xs sm:text-sm">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
              >
                GitHub ↗
              </a>
              <a
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
              >
                LinkedIn ↗
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Multi-Column Footer */}
      <footer className="w-full border-t border-white/10 bg-[#06080a] text-zinc-400">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 pb-10 border-b border-white/10">
            <div className="sm:col-span-2 lg:col-span-1 space-y-3 min-w-0">
              <p className="text-base font-bold text-white">
                {profile?.name || "Muhammad Muhibuddin Mukhlish"}
              </p>
              <p className="text-sm text-zinc-400 max-w-sm leading-relaxed">
                Software, cross-platform mobile, and AI/ML engineer building
                reliable products from model pipeline to production UI.
              </p>
            </div>

            <nav aria-label="Footer navigation" className="space-y-3 min-w-0">
              <p className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Navigation
              </p>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#home" className="hover:text-white transition-colors">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-white transition-colors">
                    About
                  </a>
                </li>
                <li>
                  <a href="#experience" className="hover:text-white transition-colors">
                    Experience
                  </a>
                </li>
                <li>
                  <a href="#projects" className="hover:text-white transition-colors">
                    Projects
                  </a>
                </li>
                <li>
                  <a href="#certificates" className="hover:text-white transition-colors">
                    Certifications
                  </a>
                </li>
              </ul>
            </nav>

            <div className="space-y-3 min-w-0">
              <p className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Connect
              </p>
              <ul className="space-y-2 text-sm">
                <li>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-cyan-300 transition-colors"
                  >
                    GitHub ↗
                  </a>
                </li>
                <li>
                  <a
                    href={LINKEDIN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-cyan-300 transition-colors"
                  >
                    LinkedIn ↗
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="hover:text-cyan-300 transition-colors break-all"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm">
            <p className="text-center sm:text-left leading-tight">
              &copy; {new Date().getFullYear()}{" "}
              {profile?.name || "Muhammad Muhibuddin Mukhlish"}. All rights reserved.
            </p>
            <a
              href="#home"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] font-mono text-xs text-zinc-300 hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded px-3 py-1.5"
            >
              Back to Top <span aria-hidden="true">↑</span>
            </a>
          </div>
        </div>
      </footer>

      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        email={CONTACT_EMAIL}
      />
    </>
  );
}
