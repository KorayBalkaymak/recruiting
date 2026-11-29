"use client";

import { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";

function isPdf(mimeType: string | null | undefined, fileName: string) {
  return (mimeType ?? "").includes("pdf") || fileName.toLowerCase().endsWith(".pdf");
}

export function DocumentPreview({
  title,
  fileName,
  mimeType,
  href,
}: {
  title: string;
  fileName: string | null;
  mimeType?: string | null;
  href: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    const node = frameRef.current;
    if (!node || !fileName || !isPdf(mimeType, fileName)) return;

    const root = node.closest("[data-crm-scroll]") ?? node.closest(".overflow-y-auto");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setShowPreview(true);
      },
      { root: root instanceof Element ? root : null, rootMargin: "160px", threshold: 0.01 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [fileName, mimeType]);

  if (!fileName) {
    return (
      <div className="rounded-md border border-dashed border-white/20 px-4 py-8 text-center text-sm text-white/60">
        {title}: noch keine Datei
      </div>
    );
  }

  const previewHref = `${href}?preview=1`;

  return (
    <div className="overflow-hidden rounded-md border border-white/15 bg-[#0B1038]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-white">
          <FileText className="h-4 w-4 shrink-0 text-[#E4572E]" strokeWidth={1.75} />
          <span className="truncate">{title}</span>
        </p>
        <a href={href} className="shrink-0 text-xs font-medium text-[#8B96D9] hover:underline">
          Herunterladen
        </a>
      </div>
      {isPdf(mimeType, fileName) ? (
        <div ref={frameRef} className="h-[420px] w-full bg-white">
          {showPreview ? (
            <iframe
              src={previewHref}
              title={title}
              className="h-full w-full bg-white"
              loading="lazy"
            />
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-ink-muted">
              Vorschau erscheint beim Scrollen
            </p>
          )}
        </div>
      ) : (
        <p className="px-4 py-6 text-sm text-white/65">
          {fileName} — Vorschau nur für PDF. Datei über „Herunterladen“ öffnen.
        </p>
      )}
    </div>
  );
}
