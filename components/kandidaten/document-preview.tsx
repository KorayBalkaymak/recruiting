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
  if (!fileName) {
    return (
      <div className="border border-dashed border-[#E8E4DC] bg-[#F7F4EE] px-4 py-10 text-center text-sm text-[#0A111B]/55">
        {title}: noch keine Datei
      </div>
    );
  }

  const previewHref = `${href}?preview=1`;

  return (
    <div className="overflow-hidden border border-[#E8E4DC] bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-[#E8E4DC] bg-[#F7F4EE] px-4 py-2.5">
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-[#0A111B]">
          <FileText className="h-4 w-4 shrink-0 text-[#E4572E]" strokeWidth={1.75} />
          <span className="truncate">{title}</span>
        </p>
        <a
          href={href}
          className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E4572E] hover:underline"
        >
          Herunterladen
        </a>
      </div>
      {isPdf(mimeType, fileName) ? (
        <div className="relative h-[420px] w-full bg-white">
          <iframe
            src={previewHref}
            title={title}
            tabIndex={-1}
            className="pointer-events-none h-full w-full bg-white"
          />
          <a
            href={previewHref}
            target="_blank"
            rel="noreferrer"
            className="absolute inset-0"
            aria-label={`${title} in neuem Tab öffnen`}
          />
        </div>
      ) : (
        <p className="px-4 py-6 text-sm text-[#0A111B]/65">
          {fileName} — Vorschau nur für PDF. Datei über „Herunterladen“ öffnen.
        </p>
      )}
    </div>
  );
}
