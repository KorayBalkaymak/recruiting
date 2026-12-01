"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, Paperclip, Trash2 } from "lucide-react";
import type { ContractDocumentListItem } from "@/lib/contracts/types";

export function ContractDocuments({
  contractId,
  documents,
}: {
  contractId: string;
  documents: ContractDocumentListItem[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    const form = new FormData();
    form.set("file", file);
    startTransition(async () => {
      const response = await fetch(`/api/vertraege/${contractId}/dokumente`, {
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
      const response = await fetch(`/api/vertraege/${contractId}/dokumente/${documentId}`, {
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
    <div className="min-w-[220px] space-y-2">
      {documents.length > 0 ? (
        <ul className="space-y-1">
          {documents.map((doc) => (
            <li key={doc.id} className="flex items-center gap-2">
              <a
                href={`/api/vertraege/${contractId}/dokumente/${doc.id}`}
                className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-[#0a131c] underline-offset-2 hover:text-[#E4572E] hover:underline"
              >
                <Paperclip className="h-3 w-3 shrink-0 text-[#E4572E]" strokeWidth={1.75} />
                <span className="truncate">{doc.fileName}</span>
              </a>
              <button
                type="button"
                className="shrink-0 text-ink-muted hover:text-[#E4572E] disabled:opacity-50"
                aria-label={`${doc.fileName} entfernen`}
                disabled={isPending}
                onClick={() => remove(doc.id)}
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-ink-muted">Noch keine Datei.</p>
      )}

      <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[#E4572E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#d14b24]">
        <FilePlus2 className="h-3 w-3" strokeWidth={2} />
        {isPending ? "Speichern…" : "Dokument hinzufügen"}
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          disabled={isPending}
          onChange={(event) => upload(event.target.files?.[0])}
        />
      </label>
      {error ? <p className="text-[11px] text-red-600">{error}</p> : null}
    </div>
  );
}
