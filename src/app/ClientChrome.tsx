'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import IntroLoader from '@/components/IntroLoader';

const navItems = [
  { id: 'home', label: 'Home', href: '/#home' },
  { id: 'about', label: 'About', href: '/#about' },
  { id: 'experience', label: 'Experience', href: '/#experience' },
  { id: 'projects', label: 'Projects', href: '/#projects' },
  { id: 'certificates', label: 'Certifications', href: '/#certificates' },
  { id: 'contact', label: 'Contact', href: '/#contact' },
];

const socialLinks = [
  {
    platform: 'GitHub',
    href: 'https://github.com/klissh',
    iconPath: '/icons/github_icon.svg',
  },
  {
    platform: 'LinkedIn',
    href: 'https://www.linkedin.com/in/muhammad-muhibuddin-mukhlish/',
    iconPath: '/icons/linkedin_icon.svg',
  },
  {
    platform: 'Email',
    href: 'https://mail.google.com/mail/?view=cm&fs=1&to=muhammad.muhibuddin.mukhlish@gmail.com',
    iconPath: '/icons/gmail_icon.svg',
  },
];

function PublicChrome({
  pathname,
  children,
}: {
  pathname: string | null;
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('home');

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (!window.location.hash) {
      window.scrollTo(0, 0);
    }
  }, []);

  useEffect(() => {
    if (pathname !== '/') return;

    const sectionElements = navItems
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    if (sectionElements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      {
        rootMargin: '-30% 0px -55% 0px',
        threshold: 0,
      }
    );

    for (const el of sectionElements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="bg-[#06080a] text-zinc-100 min-h-screen flex flex-col">
      <IntroLoader />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-full focus:bg-cyan-400 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-zinc-950 focus:outline-none focus:ring-2 focus:ring-cyan-200"
      >
        Skip to content
      </a>

      {/* Floating Header */}
      <header className="sticky top-0 z-50 w-full px-4 md:px-8 pt-4 pb-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <Link
            href="/#home"
            aria-label="Back to home"
            className="shrink-0 rounded-xl p-1 transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Image
              src="/logo/cuklis-logo-putih.png"
              alt="Muhammad Muhibuddin Mukhlish Logo"
              width={44}
              height={44}
              priority
              className="w-10 h-10 md:w-11 md:h-11 object-contain"
            />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 xl:gap-1.5 backdrop-blur-md bg-black/70 border border-white/10 rounded-full px-3 py-2 shadow-lg shadow-black/40"
          >
            {navItems.map((item) => {
              const isActive = pathname === '/' && activeSection === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`whitespace-nowrap px-3.5 xl:px-4 py-1.5 min-h-[40px] flex items-center rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isActive
                      ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/30'
                      : 'text-zinc-300 hover:text-white hover:bg-white/[0.06] border border-transparent'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Spacer on desktop to balance logo width, hamburger button on mobile */}
          <div className="hidden lg:block w-11 shrink-0" aria-hidden="true" />

          <button
            type="button"
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full backdrop-blur-md bg-black/70 border border-white/10 text-zinc-100 hover:border-cyan-400/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            <span className="relative w-5 h-4 flex flex-col justify-between">
              <span
                className={`block h-0.5 w-5 bg-current rounded-full transition-transform duration-200 ${
                  mobileMenuOpen ? 'translate-y-[7px] rotate-45' : ''
                }`}
              />
              <span
                className={`block h-0.5 w-5 bg-current rounded-full transition-opacity duration-200 ${
                  mobileMenuOpen ? 'opacity-0' : 'opacity-100'
                }`}
              />
              <span
                className={`block h-0.5 w-5 bg-current rounded-full transition-transform duration-200 ${
                  mobileMenuOpen ? '-translate-y-[7px] -rotate-45' : ''
                }`}
              />
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      <div
        id="mobile-nav-drawer"
        aria-hidden={!mobileMenuOpen}
        className={`lg:hidden fixed inset-x-0 top-[76px] z-40 bg-[#06080a]/95 backdrop-blur-md border-b border-white/10 transition-all duration-200 ${
          mobileMenuOpen
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        <nav aria-label="Mobile navigation" className="flex flex-col px-6 py-5 space-y-1.5">
          {navItems.map((item) => {
            const isActive = pathname === '/' && activeSection === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                tabIndex={mobileMenuOpen ? 0 : -1}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`min-h-[44px] flex items-center px-4 py-3 rounded-xl text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isActive
                    ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/30'
                    : 'text-zinc-200 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {children}

      {/* Sticky Social Media Links */}
      <div className="hidden lg:flex fixed bottom-6 right-6 z-40 bg-[#06080a]/80 backdrop-blur-md border border-white/15 rounded-full p-2.5 flex-col items-center gap-4 shadow-lg shadow-black/50">
        {socialLinks.map((link) => (
          <Link
            key={link.platform}
            href={link.href}
            target={link.href.startsWith('http') ? '_blank' : undefined}
            rel={link.href.startsWith('http') ? 'noopener noreferrer' : undefined}
            aria-label={link.platform}
            className="p-1 rounded-full transition-transform duration-200 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Image
              src={link.iconPath}
              alt=""
              width={22}
              height={22}
              className="w-5 h-5 object-contain"
            />
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function ClientChrome({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin')) {
    return <div className="bg-slate-50 text-slate-900 min-h-screen">{children}</div>;
  }

  return <PublicChrome pathname={pathname}>{children}</PublicChrome>;
}
