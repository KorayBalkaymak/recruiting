"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen, Paperclip, Trash2, Upload } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { ContractVaultDocument } from "@/lib/contracts/types";

export function ContractVault({ documents }: { documents: ContractVaultDocument[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [isPending, startTransition] = useTransition();

  function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    const form = new FormData();
    form.set("file", file);
    startTransition(async () => {
      const response = await fetch("/api/vertraege/dokumente", {
        method: "POST",
        body: form,
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error ?? "Upload fehlgeschlagen.");
        return;
      }
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    });
  }

  function remove(documentId: string) {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/vertraege/dokumente/${documentId}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error ?? "Löschen fehlgeschlagen.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="crm-panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-surface-border px-5 py-3.5">
        <div>
          <h2 className="text-sm font-medium tracking-tight text-ink">Dokumentenbunker</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Dateien hier ablegen. Sie bleiben auf dieser Seite gespeichert.
          </p>
        </div>
        <span className="bg-[#E4572E] px-2 py-0.5 text-[11px] font-semibold text-white">
          {documents.length}
        </span>
      </div>

      <div className="p-5">
        <label
          className={`flex min-h-[11rem] cursor-pointer flex-col items-center justify-center border border-dashed px-6 text-center transition-colors ${
            dragging ? "border-[#E4572E] bg-[#E4572E]/10" : "border-[#E4572E]/55 bg-white hover:border-[#E4572E] hover:bg-[#FFF7F4]"
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            upload(event.dataTransfer.files[0]);
          }}
        >
          <FolderOpen className="h-8 w-8 text-[#E4572E]" strokeWidth={1.5} />
          <span className="mt-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#E4572E]">
            {isPending ? "Wird gespeichert…" : "Hier klicken oder Datei ablegen"}
          </span>
          <span className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
            <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
            PDF, DOC oder DOCX · max. 8 MB
          </span>
          <input
            ref={inputRef}
            type="file"
            className="sr-only"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            disabled={isPending}
            onChange={(event) => upload(event.target.files?.[0])}
          />
        </label>

        {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}

        {documents.length > 0 ? (
          <ul className="mt-5 divide-y divide-[#E8E4DC] border border-[#E8E4DC]">
            {documents.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-3 bg-white px-4 py-3">
                <a
                  href={`/api/vertraege/dokumente/${doc.id}`}
                  className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-[#0a131c] hover:text-[#E4572E]"
                >
                  <Paperclip className="h-4 w-4 shrink-0 text-[#E4572E]" strokeWidth={1.75} />
                  <span className="truncate">{doc.fileName}</span>
                  <span className="shrink-0 text-xs font-normal text-ink-muted">
                    {formatDate(doc.createdAt)}
                  </span>
                </a>
                <button
                  type="button"
                  className="shrink-0 text-ink-muted hover:text-[#E4572E] disabled:opacity-50"
                  aria-label={`${doc.fileName} entfernen`}
                  disabled={isPending}
                  onClick={() => remove(doc.id)}
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-center text-sm text-ink-muted">Noch keine Datei hinterlegt.</p>
        )}
      </div>
    </section>
  );
}
