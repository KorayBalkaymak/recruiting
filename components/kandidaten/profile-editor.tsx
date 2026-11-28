"use client";

import { useRef, useState, useTransition } from "react";
import { Check, FileUp, Upload } from "lucide-react";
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
    <div className="flex flex-col gap-5 rounded-lg bg-[#E4572E] p-5 text-white shadow-panel">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/70">
          Portal-Freigabe
        </p>
        <h2 className="mt-1 text-lg font-semibold tracking-tight">Überarbeitetes Profil</h2>
        <p className="mt-1.5 max-w-[54ch] text-sm leading-6 text-white/85">
          Nur dieses PDF wird im Kandidatenportal sichtbar. Lebenslauf und Qualifikationen bleiben
          intern in der Recruiter-Ansicht. Ohne bearbeitetes PDF gibt es keine Veröffentlichung.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-white">Profil-Titel (anonymisiert)</label>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="z. B. Senior Java-Entwickler (m/w/d)"
        />
      </div>

      {publicName ? (
        <div className="border border-white/25 bg-black/20 px-4 py-3">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/55">
            Öffentlicher Name
          </p>
          <p className="mt-1 text-xl font-semibold tracking-tight">{publicName}</p>
          <p className="mt-1 text-xs text-white/70">
            So erscheint das Talent im Portal — ohne Klarnamen.
          </p>
        </div>
      ) : null}

      <div>
        <p className="text-sm font-medium text-white">Bearbeitetes Profil-PDF</p>
        {storedName ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border border-white/25 bg-black/10 px-3 py-2.5">
            <p className="text-sm text-white">{storedName}</p>
            <a
              href={`${endpoint}?preview=1`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium uppercase tracking-[0.12em] text-white/85 underline-offset-2 hover:underline"
            >
              Vorschau
            </a>
          </div>
        ) : (
          <p className="mt-2 text-sm text-white/80">Noch kein überarbeitetes Profil hinterlegt.</p>
        )}

        <label
          htmlFor="expose-file"
          className={cn(
            "mt-3 flex min-h-[7.5rem] cursor-pointer flex-col items-center justify-center border border-dashed border-white/40 bg-black/10 px-6 text-center",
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
          <input
            ref={inputRef}
            id="expose-file"
            type="file"
            name="file"
            className="sr-only"
            accept="application/pdf,.pdf"
            onChange={(event) => pickFile(event.target.files?.[0])}
          />
          <FileUp className="h-5 w-5 text-white/80" strokeWidth={1.6} />
          <span className="mt-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-white">
            PDF wählen oder hierher ziehen
          </span>
          <span className="mt-1 text-sm text-white/75">{pickedName ?? "Nur PDF, maximal 8 MB"}</span>
        </label>
        <button
          type="button"
          disabled={isUploading}
          onClick={uploadPicked}
          className="mt-3 inline-flex h-11 items-center justify-center gap-2 border border-white/35 bg-white/10 px-5 text-[12px] font-semibold uppercase tracking-[0.14em] text-white hover:bg-white/15 disabled:opacity-50"
        >
          <Upload className="h-4 w-4" />
          {isUploading ? "Wird gespeichert…" : storedName ? "PDF ersetzen" : "PDF hochladen"}
        </button>
        {uploadError ? <p className="mt-2 text-sm text-white">{uploadError}</p> : null}
      </div>

      {storedName ? (
        <div className="overflow-hidden border border-white/20 bg-white">
          <iframe
            src={`${endpoint}?preview=1`}
            title="Überarbeitetes Profil"
            className="h-[420px] w-full"
          />
        </div>
      ) : null}

      <div className="border-t border-white/20 pt-4">
        <p className="text-sm text-white/85">
          {approved
            ? "Sichtbar im Kandidatenportal — nur das bearbeitete PDF, mit anonymisiertem Namen."
            : portalStatus
              ? `Aktueller Status: ${portalStatusLabels[portalStatus]}`
              : "Noch keine Portal-Einreichung vorhanden."}
        </p>
        {approved ? (
          <div className="mt-4 flex h-14 items-center justify-center gap-2 bg-[#141414] text-[13px] font-semibold uppercase tracking-[0.18em] text-white">
            <Check className="h-5 w-5 text-[#E4572E]" strokeWidth={2.2} />
            Freigegeben{publicName ? ` · ${publicName}` : ""}
          </div>
        ) : (
          <button
            type="button"
            onClick={approve}
            disabled={isApproving || !canApprove}
            className={cn(
              "mt-4 flex h-14 w-full items-center justify-center gap-3 bg-[#141414] text-[13px] font-semibold uppercase tracking-[0.2em] text-white transition-colors",
              canApprove
                ? "hover:bg-black"
                : "cursor-not-allowed opacity-45"
            )}
          >
            {isApproving ? "Wird freigegeben…" : "Fürs Kandidatenportal freigeben"}
          </button>
        )}
      </div>
      {approveError ? <p className="text-sm text-white">{approveError}</p> : null}
      {!canApprove && !approved ? (
        <p className="text-xs text-white/75">
          {storedName
            ? "Freigabe ist möglich, sobald das Profil vom Kandidaten zur Prüfung eingereicht wurde."
            : "Ohne bearbeitetes Profil-PDF darf nichts ins Portal."}
        </p>
      ) : null}
    </div>
  );
}
