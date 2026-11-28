"use client";

import { useRef, useState, useTransition } from "react";
import { Check, FileText, FileUp, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { approveCandidateForPortalAction } from "@/app/(app)/kandidaten/actions";
import type { PortalProfileStatus } from "@/lib/candidate/portal-types";
import { portalStatusLabels } from "@/lib/candidate/status-labels";
import { cn } from "@/lib/utils";

export function ProfileEditor({
  candidateId,
  initialTitle,
  portalStatus,
  exposeFileName,
  initialPublicName,
}: {
  candidateId: string;
  initialTitle: string | null;
  portalStatus: PortalProfileStatus | null;
  exposeFileName: string | null;
  initialPublicName: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(initialTitle ?? "");
  const [pickedName, setPickedName] = useState<string | null>(null);
  const [storedName, setStoredName] = useState<string | null>(exposeFileName);
  const [publicName, setPublicName] = useState<string | null>(initialPublicName);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [approved, setApproved] = useState(portalStatus === "approved");
  const [isUploading, startUpload] = useTransition();
  const [isApproving, startApprove] = useTransition();

  const endpoint = `/api/kandidaten/${candidateId}/expose`;
  const canApprove =
    Boolean(storedName) && (portalStatus === "submitted" || portalStatus === "in_review");

  function pickFile(file: File | undefined) {
    if (!file || !inputRef.current) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    inputRef.current.files = transfer.files;
    setPickedName(file.name);
    setUploadError(null);
  }

  function uploadPicked() {
    const input = inputRef.current;
    if (!input?.files?.[0]) {
      setUploadError("Bitte zuerst eine PDF-Datei wählen.");
      return;
    }
    const data = new FormData();
    data.append("file", input.files[0]);
    startUpload(async () => {
      setUploadError(null);
      const res = await fetch(endpoint, { method: "POST", body: data });
      const json = (await res.json().catch(() => ({}))) as { error?: string; fileName?: string };
      if (!res.ok) {
        setUploadError(json.error ?? "Upload fehlgeschlagen.");
        return;
      }
      setStoredName(json.fileName ?? pickedName);
      setPickedName(null);
      input.value = "";
    });
  }

  function approve() {
    startApprove(async () => {
      setApproveError(null);
      try {
        const result = await approveCandidateForPortalAction(candidateId, title);
        setApproved(true);
        if (result.publicName) setPublicName(result.publicName);
      } catch (error) {
        setApproveError(error instanceof Error ? error.message : "Freigabe fehlgeschlagen.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-[#E4572E] p-4 text-white shadow-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/65">
            Portal-Freigabe
          </p>
          <h2 className="mt-0.5 text-[15px] font-semibold tracking-tight">Überarbeitetes Profil</h2>
        </div>
        {publicName ? (
          <p className="bg-[#141414] px-2.5 py-1 text-[11px] font-medium tracking-wide text-white">
            {publicName}
          </p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/75">
            Titel (anonymisiert)
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="z. B. Senior Java-Entwickler (m/w/d)"
            className="h-9"
          />
        </div>
        <p className="text-[11px] text-white/75 sm:pb-2">
          {approved
            ? "Sichtbar im Portal"
            : portalStatus
              ? portalStatusLabels[portalStatus]
              : "Keine Einreichung"}
        </p>
      </div>

      {storedName ? (
        <div className="overflow-hidden rounded-md border border-white/15 bg-[#0B1038]">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
            <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-white">
              <FileText className="h-4 w-4 shrink-0 text-white" strokeWidth={1.75} />
              <span className="truncate">Überarbeitetes Profil</span>
            </p>
            <a href={endpoint} className="shrink-0 text-xs font-medium text-white/75 hover:underline">
              Herunterladen
            </a>
          </div>
          <iframe
            src={`${endpoint}?preview=1`}
            title="Überarbeitetes Profil"
            className="h-[420px] w-full bg-white"
          />
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-white/20 px-4 py-8 text-center text-sm text-white/70">
          Überarbeitetes Profil: noch keine Datei
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor="expose-file"
          className={cn(
            "inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-white/25 bg-black/10 px-3 text-xs font-medium text-white",
            dragging && "border-white bg-black/20"
          )}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            pickFile(event.dataTransfer.files[0]);
          }}
        >
          <FileUp className="h-3.5 w-3.5" strokeWidth={1.75} />
          {pickedName ?? (storedName ? "PDF ersetzen" : "PDF wählen")}
        </label>
        <button
          type="button"
          disabled={isUploading || !pickedName}
          onClick={uploadPicked}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#141414] px-3 text-xs font-semibold text-white disabled:opacity-40"
        >
          <Upload className="h-3.5 w-3.5" />
          {isUploading ? "Wird gespeichert…" : "Hochladen"}
        </button>
        <input
          ref={inputRef}
          id="expose-file"
          type="file"
          name="file"
          className="sr-only"
          accept="application/pdf,.pdf"
          onChange={(event) => pickFile(event.target.files?.[0])}
        />
      </div>
      {uploadError ? <p className="text-[12px] text-white">{uploadError}</p> : null}

      {approved ? (
        <div className="flex h-11 items-center justify-center gap-2 bg-[#141414] text-[12px] font-semibold uppercase tracking-[0.16em] text-white">
          <Check className="h-4 w-4 text-[#E4572E]" strokeWidth={2.2} />
          Freigegeben{publicName ? ` · ${publicName}` : ""}
        </div>
      ) : (
        <button
          type="button"
          onClick={approve}
          disabled={isApproving || !canApprove}
          className={cn(
            "flex h-11 w-full items-center justify-center bg-[#141414] text-[12px] font-semibold uppercase tracking-[0.16em] text-white transition-colors",
            canApprove ? "hover:bg-black" : "cursor-not-allowed opacity-45"
          )}
        >
          {isApproving ? "Wird freigegeben…" : "Fürs Kandidatenportal freigeben"}
        </button>
      )}
      {approveError ? <p className="text-[12px] text-white">{approveError}</p> : null}
      {!canApprove && !approved ? (
        <p className="text-[11px] text-white/70">
          {storedName
            ? "Freigabe nach Einreichung durch den Kandidaten."
            : "Ohne bearbeitetes PDF keine Veröffentlichung."}
        </p>
      ) : null}
    </div>
  );
}
