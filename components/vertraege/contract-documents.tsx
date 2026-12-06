"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen, Paperclip, Trash2, Upload } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { ContractDocumentListItem } from "@/lib/contracts/types";

export function ContractDocuments({
  contractId,
  contractNumber,
  companyName,
  documents,
}: {
  contractId: string;
  contractNumber: string;
  companyName?: string | null;
  documents: ContractDocumentListItem[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [isPending, startTransition] = useTransition();
  const count = documents.length;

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
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-2 border border-[#C85A32] bg-white px-2.5 py-1.5 text-left hover:bg-[#C85A32] hover:text-white"
        >
          <FolderOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">
            {count === 0 ? "Ordner öffnen" : `${count} Datei${count === 1 ? "" : "en"}`}
          </span>
        </button>
      </SheetTrigger>
      <SheetContent className="bg-white">
        <SheetHeader>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#C85A32]">
            Dokumentenbunker
          </p>
          <SheetTitle className="mt-1">{contractNumber}</SheetTitle>
          <p className="mt-1 text-xs text-ink-muted">{companyName ?? "Vertrag"}</p>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
          <label
            className={`flex min-h-[10rem] cursor-pointer flex-col items-center justify-center border border-dashed px-5 text-center ${
              dragging ? "border-[#C85A32] bg-[#C85A32]/10" : "border-[#C85A32]/50 bg-[#F7F4EE]"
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
            <Upload className="h-5 w-5 text-[#C85A32]" strokeWidth={1.75} />
            <span className="mt-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#C85A32]">
              {isPending ? "Wird gespeichert…" : "Datei wählen oder hierher ziehen"}
            </span>
            <span className="mt-2 text-sm text-ink-muted">PDF, DOC oder DOCX · max. 8 MB</span>
            <input
              ref={inputRef}
              type="file"
              className="sr-only"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              disabled={isPending}
              onChange={(event) => upload(event.target.files?.[0])}
            />
          </label>

          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#C85A32]">
              Hinterlegt auf dieser Seite
            </p>
            {documents.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">Noch keine Datei in diesem Ordner.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#E8E4DC] border border-[#E8E4DC]">
                {documents.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <a
                      href={`/api/vertraege/${contractId}/dokumente/${doc.id}`}
                      className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-[#0a131c] hover:text-[#C85A32]"
                    >
                      <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#C85A32]" strokeWidth={1.75} />
                      <span className="truncate">{doc.fileName}</span>
                    </a>
                    <button
                      type="button"
                      className="shrink-0 text-ink-muted hover:text-[#C85A32] disabled:opacity-50"
                      aria-label={`${doc.fileName} entfernen`}
                      disabled={isPending}
                      onClick={() => remove(doc.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
