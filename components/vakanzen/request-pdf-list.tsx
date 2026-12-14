import { FileText } from "lucide-react";
import type { VacancyRequestDocument } from "@/lib/marketplace/request-documents";

export function RequestPdfList({
  documents,
  variant = "light",
}: {
  documents: VacancyRequestDocument[];
  variant?: "light" | "onOrange";
}) {
  if (documents.length === 0) return null;
  const linkClass =
    variant === "onOrange"
      ? "inline-flex items-center gap-1.5 text-sm font-medium text-white underline decoration-white/50 underline-offset-2 hover:decoration-white"
      : "inline-flex items-center gap-1.5 text-sm font-medium text-[#C85A32] hover:underline";

  return (
    <div className={variant === "onOrange" ? "mt-3" : "mt-4 border-t border-surface-border pt-4"}>
      <p
        className={
          variant === "onOrange"
            ? "mb-1 text-[11px] font-medium uppercase tracking-[0.16em] text-white/80"
            : "mb-1 text-xs font-medium uppercase tracking-wide text-ink-muted"
        }
      >
        PDF-Anhänge
      </p>
      <ul className="flex flex-col gap-1">
        {documents.map((doc) => (
          <li key={doc.id}>
            <a href={`/api/anfragen/dokumente/${doc.id}`} className={linkClass}>
              <FileText className="h-3.5 w-3.5 shrink-0" />
              {doc.fileName}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
