"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { isSafeHttpUrl } from "@/utils/urlValidation";
import { usePointerSpotlight } from "@/hooks/usePointerSpotlight";

interface CertificateCardProps {
  certificate: {
    id: number;
    title: string;
    imageSrc: string;
    link: string;
    issuer?: string | null;
    issuedYear?: string | null;
    credentialId?: string | null;
  };
  index?: number;
}

const CertificateCard: React.FC<CertificateCardProps> = React.memo(
  ({ certificate, index = 0 }) => {
    const hasSafeLink = isSafeHttpUrl(certificate.link);
    const hasImage = Boolean(certificate.imageSrc && certificate.imageSrc.trim());
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const spotlight = usePointerSpotlight<HTMLElement>();

    const indexLabel = String(index + 1).padStart(2, "0");
    const issuerLine = [certificate.issuer, certificate.issuedYear]
      .filter((v): v is string => Boolean(v && v.trim()))
      .join(" · ");

    const openDialog = () => {
      if (!hasImage || !dialogRef.current) return;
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
          {/* Subtle card header strip */}
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-[11px] font-mono tracking-wider text-zinc-400">
            <span className="text-cyan-400 font-semibold">
              {indexLabel} · CERTIFICATION
            </span>
            <span>{certificate.issuedYear || (hasImage ? "PREVIEWABLE" : "CREDENTIAL")}</span>
          </div>

          {/* Clickable Thumbnail */}
          <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
            {hasImage ? (
              <button
                type="button"
                onClick={openDialog}
                aria-label={`Preview ${certificate.title} certificate`}
                className="group/thumb relative block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400"
              >
                <Image
                  src={certificate.imageSrc}
                  alt={`${certificate.title} certificate`}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover opacity-100 group-hover/thumb:scale-105 transition-transform duration-300"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-2.5 right-2.5 rounded-full border border-white/20 bg-[#06080a]/85 px-3 py-1 text-[11px] font-mono text-zinc-100 opacity-0 group-hover/thumb:opacity-100 group-focus-visible/thumb:opacity-100 transition-opacity"
                >
                  Preview ↗
                </span>
              </button>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
                No certificate preview
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col justify-between p-5 gap-4">
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-white group-hover:text-cyan-300 transition-colors leading-snug">
                {certificate.title}
              </h3>
              {issuerLine && (
                <p className="mt-1.5 text-sm text-zinc-400">{issuerLine}</p>
              )}
              {certificate.credentialId && (
                <p className="mt-2 font-mono text-[11px] text-zinc-500 break-all">
                  ID: {certificate.credentialId}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
              {hasSafeLink ? (
                <a
                  href={certificate.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-medium text-cyan-400 hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                >
                  Verify Credential <span aria-hidden="true">↗</span>
                </a>
              ) : (
                <span className="text-xs font-mono text-zinc-500">Verified Record</span>
              )}

              {hasImage && (
                <button
                  type="button"
                  onClick={openDialog}
                  className="inline-flex items-center justify-center min-h-[40px] px-2.5 text-xs font-mono text-zinc-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                >
                  Expand
                </button>
              )}
            </div>
          </div>
        </article>

        {hasImage && (
          <dialog
            ref={dialogRef}
            onClose={() => setIsOpen(false)}
            onClick={(e) => {
              if (e.target === dialogRef.current) {
                closeDialog();
              }
            }}
            aria-labelledby={`cert-dialog-title-${certificate.id}`}
            className="cert-dialog m-auto w-[calc(100vw-1.5rem)] max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0f14] p-0 text-zinc-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <span className="font-mono text-xs text-cyan-400">
                {indexLabel} · CERTIFICATE PREVIEW
              </span>
              <button
                type="button"
                onClick={closeDialog}
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] min-h-[40px] px-3.5 py-1.5 font-mono text-xs text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Close (Esc)
              </button>
            </div>

            {isOpen && (
              <div className="p-4 sm:p-6 space-y-5">
                <div className="relative h-[58vh] sm:h-[68vh] w-full overflow-hidden rounded-xl border border-white/10 bg-[#06080a]">
                  <Image
                    src={certificate.imageSrc}
                    alt={`${certificate.title} certificate preview`}
                    fill
                    sizes="90vw"
                    className="object-contain"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-white/10 pt-4">
                  <div className="space-y-1">
                    {issuerLine && (
                      <p className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                        {issuerLine}
                      </p>
                    )}
                    <h4
                      id={`cert-dialog-title-${certificate.id}`}
                      className="text-base sm:text-lg font-semibold text-white"
                    >
                      {certificate.title}
                    </h4>
                    {certificate.credentialId && (
                      <p className="font-mono text-xs text-zinc-400 break-all">
                        Credential ID: {certificate.credentialId}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {hasSafeLink && (
                      <a
                        href={certificate.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-full bg-cyan-400 hover:bg-cyan-300 min-h-[40px] px-5 py-2 text-sm font-semibold text-zinc-950 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                      >
                        Verify Credential <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={closeDialog}
                      className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] min-h-[40px] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </dialog>
        )}
      </>
    );
  }
);

CertificateCard.displayName = "CertificateCard";

export default CertificateCard;
