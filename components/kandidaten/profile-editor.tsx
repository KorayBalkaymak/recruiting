"use client";

import { useRef, useState, useTransition } from "react";
import { Check, FileUp, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { DocumentPreview } from "@/components/kandidaten/document-preview";
import { approveCandidateForPortalAction } from "@/app/(app)/kandidaten/actions";
import type { PortalProfileStatus } from "@/lib/candidate/portal-types";
import { portalStatusLabels } from "@/lib/candidate/status-labels";
import { cn, formatCurrency, formatDate } from "@/lib/utils";

export type PortalReleaseFacts = {
  desiredRole: string | null;
  city: string | null;
  postalCode: string | null;
  hourlyRateNet: number | null;
  availabilityDate: string | null;
  skills: string[];
  keywords: string[];
  qualifications: string[];
};

export function ProfileEditor({
  candidateId,
  initialTitle,
  portalStatus,
  exposeFileName,
  initialPublicName,
  facts,
}: {
  candidateId: string;
  initialTitle: string | null;
  portalStatus: PortalProfileStatus | null;
  exposeFileName: string | null;
  initialPublicName: string | null;
  facts: PortalReleaseFacts | null;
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

      {facts ? (
        <div className="flex flex-col gap-3 border border-white/20 bg-black/10 p-3">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Fact label="Tätigkeit" value={facts.desiredRole} />
            <Fact
              label="Standort"
              value={[facts.city, facts.postalCode].filter(Boolean).join(", ") || null}
            />
            <Fact
              label="Stundensatz (netto)"
              value={
                facts.hourlyRateNet != null ? `${formatCurrency(facts.hourlyRateNet)} / Std.` : null
              }
            />
            <Fact
              label="Verfügbar ab"
              value={facts.availabilityDate ? formatDate(facts.availabilityDate) : null}
            />
          </dl>
          <div className="grid gap-3 sm:grid-cols-3">
            <ChipList label="Skills" values={facts.skills} />
            <ChipList label="Schlagworte" values={facts.keywords} />
            <ChipList label="Qualifikationen" values={facts.qualifications} />
          </div>
        </div>
      ) : null}

      <div className="flex w-full justify-center">
        <div className="w-full max-w-[32rem]">
          <DocumentPreview
            title="Überarbeitetes Profil"
            fileName={storedName}
            mimeType="application/pdf"
            href={endpoint}
          />
        </div>
      </div>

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

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/65">{label}</dt>
      <dd className="mt-0.5 text-sm text-white">{value?.trim() ? value : "—"}</dd>
    </div>
  );
}

function ChipList({ label, values }: { label: string; values: string[] }) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/65">{label}</p>
      {values.length === 0 ? (
        <p className="mt-1 text-sm text-white/70">—</p>
      ) : (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {values.map((value, index) => (
            <span key={`${label}-${value}-${index}`} className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs text-white">
              {value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
