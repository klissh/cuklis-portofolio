"use client";

import React, { useEffect, useRef, useState } from "react";

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  email: string;
}

export default function ContactModal({
  isOpen,
  onClose,
  email,
}: ContactModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const composedSubject = subject.trim() || "Portfolio Inquiry";
  const greeting = name.trim()
    ? `Hi Muhammad,\n\nMy name is ${name.trim()}.\n\n`
    : "";
  const composedBody = (greeting + message.trim()).trim();

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    email
  )}&su=${encodeURIComponent(composedSubject)}&body=${encodeURIComponent(
    composedBody
  )}`;

  const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(
    composedSubject
  )}&body=${encodeURIComponent(composedBody)}`;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = mailtoUrl;
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="contact-modal-title"
      className="cert-dialog m-auto w-[calc(100vw-1.5rem)] max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0f14] p-0 text-zinc-100 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            DIRECT MESSAGE
          </p>
          <h3
            id="contact-modal-title"
            className="mt-1 text-lg sm:text-xl font-bold text-white"
          >
            Send an Email
          </h3>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-400 break-all">
            {email}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close contact dialog"
          className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-sm font-medium text-zinc-300 transition-colors hover:border-cyan-400/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          ×
        </button>
      </div>

      <div className="p-6 space-y-4">
        <div>
          <label
            htmlFor="contact-name"
            className="block text-xs font-medium uppercase tracking-wider text-zinc-400 mb-1.5"
          >
            Your Name
          </label>
          <input
            id="contact-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>

        <div>
          <label
            htmlFor="contact-subject"
            className="block text-xs font-medium uppercase tracking-wider text-zinc-400 mb-1.5"
          >
            Subject
          </label>
          <input
            id="contact-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Software Engineer Opportunity / Project Collaboration"
            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>

        <div>
          <label
            htmlFor="contact-message"
            className="block text-xs font-medium uppercase tracking-wider text-zinc-400 mb-1.5"
          >
            Message
          </label>
          <textarea
            id="contact-message"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Hi Muhammad, I would like to discuss..."
            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Open in Gmail Web ↗
          </a>

          <a
            href={mailtoUrl}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/20 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.1] hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            Open Mail App
          </a>

          <button
            type="button"
            onClick={handleCopyEmail}
            aria-live="polite"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/15 bg-transparent px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-cyan-400/40 hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copied ? "Copied!" : "Copy Email"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
