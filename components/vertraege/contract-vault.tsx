"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";

export function ContractVaultUpload() {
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

  return (
    <div className="flex flex-col items-end gap-1">
      <label
        className={`inline-flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] ${
          dragging
            ? "border-[#E4572E] bg-[#E4572E] text-white"
            : "border-[#E4572E] bg-[#E4572E] text-white hover:bg-[#d14b24]"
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
        <Upload className="h-3.5 w-3.5" strokeWidth={2} />
        {isPending ? "Speichern…" : "Dokument hochladen"}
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
