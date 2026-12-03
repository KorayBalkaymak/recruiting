"use client";

import { useMemo, useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  decideOfferEmailAction,
  saveOfferEmailDraftAction,
  sendOfferEmailAction,
  submitOfferEmailAction,
} from "@/app/(app)/vakanzen/offer-email-actions";
import {
  APPROVAL_TRACK_LABELS,
  OFFER_EMAIL_LIFECYCLE_LABELS,
  type OfferEmailLifecycle,
} from "@/lib/offers/email-approval";
import type { OfferEmailPanelView } from "@/lib/offers/offer-email-types";
import { formatDateTime } from "@/lib/utils";

function fileToAttachment(file: File) {
  return new Promise<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    contentBase64: string;
  }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden."));
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const contentBase64 = result.includes(",") ? result.slice(result.indexOf(",") + 1) : result;
      resolve({
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        contentBase64,
      });
    };
    reader.readAsDataURL(file);
  });
}

function TrackCard({
  title,
  status,
  decidedByName,
  decidedAt,
  reason,
}: {
  title: string;
  status: "pending" | "approved" | "rejected";
  decidedByName: string | null;
  decidedAt: string | null;
  reason: string | null;
}) {
  const tone = status === "approved" ? "green" : status === "rejected" ? "red" : "neutral";
  return (
    <div className="border border-[#E8E4DC] bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">{title}</p>
        <Badge variant={tone}>{APPROVAL_TRACK_LABELS[status]}</Badge>
      </div>
      {decidedByName ? (
        <p className="mt-2 text-sm text-ink">
          {decidedByName}
          {decidedAt ? ` · ${formatDateTime(decidedAt)}` : ""}
        </p>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">Noch keine Entscheidung</p>
      )}
      {status === "rejected" && reason ? (
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-red-700">{reason}</p>
      ) : null}
    </div>
  );
}

export function OfferEmailPanel({ panel }: { panel: OfferEmailPanelView }) {
  const email = panel.email;
  const lifecycle = panel.lifecycle as OfferEmailLifecycle;
  const status = OFFER_EMAIL_LIFECYCLE_LABELS[lifecycle];
  const [recipientEmail, setRecipientEmail] = useState(email?.recipientEmail ?? panel.contactEmail);
  const [recipientName, setRecipientName] = useState(email?.recipientName ?? panel.contactName);
  const [subject, setSubject] = useState(
    email?.subject ?? (panel.vacancyTitle ? `Angebot: ${panel.vacancyTitle}` : "")
  );
  const [body, setBody] = useState(
    email?.body ??
      `Guten Tag ${panel.contactName || "Damen und Herren"},

vielen Dank für Ihre Anfrage „${panel.vacancyTitle}“. Anbei erhalten Sie unser Angebot.

Für Rückfragen stehen wir Ihnen gerne zur Verfügung.

Mit freundlichen Grüßen
CMS Talents`
  );
  const [offerDetails, setOfferDetails] = useState(email?.offerDetails ?? "");
  const [candidateId, setCandidateId] = useState(email?.candidateId ?? "");
  const [offerCalculationId, setOfferCalculationId] = useState(email?.offerCalculationId ?? "");
  const [files, setFiles] = useState<FileList | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const sent = Boolean(email?.sentAt);
  const readOnly = sent || !panel.canEdit;
  const recipientLabel = recipientEmail || panel.contactEmail;
  const sendHint =
    lifecycle === "fully_approved"
      ? `Geht an ${recipientLabel || "die hinterlegte Anfrage-Adresse"}.`
      : lifecycle === "pending_approval"
        ? "Wartet auf Freigabe durch KAM oder Geschäftsleitung."
        : lifecycle === "rejected"
          ? "Abgelehnt — Text anpassen und erneut zur Freigabe einreichen."
          : "Zuerst zur Freigabe einreichen. Nach der Freigabe sendest du hier.";

  const draft = useMemo(
    () => ({
      vacancyId: panel.vacancyId,
      recipientEmail,
      recipientName,
      subject,
      body,
      offerDetails,
      candidateId: candidateId || null,
      offerCalculationId: offerCalculationId || null,
    }),
    [
      panel.vacancyId,
      recipientEmail,
      recipientName,
      subject,
      body,
      offerDetails,
      candidateId,
      offerCalculationId,
    ]
  );

  async function withAttachments() {
    const attachments = files?.length
      ? await Promise.all(Array.from(files).map((file) => fileToAttachment(file)))
      : undefined;
    return { ...draft, attachments };
  }

  function run(action: () => Promise<{ error?: string } | { ok: true }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if ("error" in result && result.error) setError(result.error);
    });
  }

  return (
    <section className="crm-panel overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[#E8E4DC] bg-[#F7F4EE] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#E4572E]">
            Angebot per Mail senden
          </p>
          <h2 className="mt-1 text-base font-semibold text-ink">Angebot an die Anfrage-Adresse schicken</h2>
          <p className="mt-1 max-w-[46ch] text-sm text-ink-muted">
            {sendHint}
          </p>
        </div>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>

      {!sent ? (
        <div className="flex flex-col gap-3 border-b border-[#E8E4DC] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-ink">Angebot per Mail senden</p>
            <p className="mt-0.5 text-sm text-ink-muted">
              Empfänger: {recipientLabel || "noch keine Anfrage-Mail hinterlegt"}
            </p>
          </div>
          <Button
            type="button"
            className="min-h-11 shrink-0"
            disabled={isPending || !panel.canSend || !email}
            onClick={() =>
              email
                ? run(() =>
                    sendOfferEmailAction({
                      vacancyId: panel.vacancyId,
                      fingerprint: email.contentFingerprint,
                    })
                  )
                : undefined
            }
          >
            Angebot per Mail senden
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-ink-muted">
              Empfänger
              <Input
                className="mt-1"
                value={recipientEmail}
                onChange={(event) => setRecipientEmail(event.target.value)}
                disabled={readOnly}
                type="email"
              />
            </label>
            <label className="text-xs font-medium text-ink-muted">
              Empfängername / Unternehmen
              <Input
                className="mt-1"
                value={recipientName}
                onChange={(event) => setRecipientName(event.target.value)}
                disabled={readOnly}
              />
            </label>
          </div>
          <p className="text-xs text-ink-muted">
            {panel.companyName || "Unternehmen"}
            {panel.assignedKamName ? ` · KAM ${panel.assignedKamName}` : " · kein KAM zugewiesen"}
          </p>
          <label className="text-xs font-medium text-ink-muted">
            Betreff
            <Input
              className="mt-1"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              disabled={readOnly}
            />
          </label>
          <label className="text-xs font-medium text-ink-muted">
            E-Mail-Text
            <Textarea
              className="mt-1 min-h-48"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              disabled={readOnly}
            />
          </label>
          <label className="text-xs font-medium text-ink-muted">
            Angebotsdetails und Konditionen
            <Textarea
              className="mt-1 min-h-24"
              value={offerDetails}
              onChange={(event) => setOfferDetails(event.target.value)}
              disabled={readOnly}
              placeholder="Verrechnungssatz, Laufzeit, Einsatzort, Sonderkonditionen…"
            />
          </label>
          {panel.candidates.length > 0 ? (
            <label className="text-xs font-medium text-ink-muted">
              Kandidat
              <select
                className="mt-1 h-9 w-full rounded-md border border-surface-border bg-white px-3 text-sm text-ink"
                value={candidateId}
                disabled={readOnly}
                onChange={(event) => setCandidateId(event.target.value)}
              >
                <option value="">Bitte wählen</option>
                {panel.candidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {panel.calculations.length > 0 ? (
            <label className="text-xs font-medium text-ink-muted">
              Verknüpfte Kalkulation
              <select
                className="mt-1 h-9 w-full rounded-md border border-surface-border bg-white px-3 text-sm text-ink"
                value={offerCalculationId}
                disabled={readOnly}
                onChange={(event) => setOfferCalculationId(event.target.value)}
              >
                <option value="">Keine</option>
                {panel.calculations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="text-xs font-medium text-ink-muted">
            Anhänge
            <input
              className="mt-1 block w-full text-sm text-ink"
              type="file"
              multiple
              disabled={readOnly}
              onChange={(event) => setFiles(event.target.files)}
            />
          </label>
          {email?.attachments.length ? (
            <ul className="text-sm text-ink">
              {email.attachments.map((attachment) => (
                <li key={`${attachment.fileName}-${attachment.checksum}`}>
                  <a
                    className="text-[#E4572E] hover:underline"
                    href={`data:${attachment.mimeType};base64,${attachment.contentBase64}`}
                    download={attachment.fileName}
                  >
                    {attachment.fileName}
                  </a>
                  <span className="text-ink-muted"> · {Math.ceil(attachment.sizeBytes / 1024)} KB</span>
                </li>
              ))}
            </ul>
          ) : null}
          {lifecycle !== "draft" && !sent ? (
            <p className="text-xs text-ink-muted">
              Änderungen an Empfänger, Betreff, Text, Konditionen oder Anhängen setzen vorhandene Freigaben
              zurück.
            </p>
          ) : null}
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          {!sent ? (
            <div className="flex flex-wrap gap-2">
              {panel.canEdit ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isPending}
                  onClick={() => run(async () => saveOfferEmailDraftAction(await withAttachments()))}
                >
                  Entwurf speichern
                </Button>
              ) : null}
              {panel.canSubmit ? (
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(async () => submitOfferEmailAction(await withAttachments()))}
                >
                  Zur Freigabe einreichen
                </Button>
              ) : null}
              {panel.canSend && email ? (
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    run(() =>
                      sendOfferEmailAction({
                        vacancyId: panel.vacancyId,
                        fingerprint: email.contentFingerprint,
                      })
                    )
                  }
                >
                  Angebot per Mail senden
                </Button>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-ink">
              Versendet an {email?.recipientEmail}
              {email?.sentAt ? ` · ${formatDateTime(email.sentAt)}` : ""}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <TrackCard
            title="KAM"
            status={email?.kam.status ?? "pending"}
            decidedByName={email?.kam.decidedByName ?? null}
            decidedAt={email?.kam.decidedAt ?? null}
            reason={email?.kam.reason ?? null}
          />
          <TrackCard
            title="Geschäftsleitung"
            status={email?.gl.status ?? "pending"}
            decidedByName={email?.gl.decidedByName ?? null}
            decidedAt={email?.gl.decidedAt ?? null}
            reason={email?.gl.reason ?? null}
          />
          {email && (panel.canDecideKam || panel.canDecideGl) && !sent && lifecycle !== "rejected" ? (
            <div className="border border-[#E8E4DC] bg-[#F7F4EE] p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
                Prüfung
              </p>
              <Textarea
                className="mt-3 min-h-20"
                placeholder="Begründung bei Ablehnung (Pflicht)"
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {panel.canDecideKam && email.kam.status === "pending" ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        run(() =>
                          decideOfferEmailAction({
                            vacancyId: panel.vacancyId,
                            seat: "kam",
                            decision: "approved",
                            fingerprint: email.contentFingerprint,
                          })
                        )
                      }
                    >
                      KAM-Freigabe
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isPending}
                      onClick={() =>
                        run(() =>
                          decideOfferEmailAction({
                            vacancyId: panel.vacancyId,
                            seat: "kam",
                            decision: "rejected",
                            reason: rejectReason,
                            fingerprint: email.contentFingerprint,
                          })
                        )
                      }
                    >
                      Ablehnen
                    </Button>
                  </>
                ) : null}
                {panel.canDecideGl && email.gl.status === "pending" ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        run(() =>
                          decideOfferEmailAction({
                            vacancyId: panel.vacancyId,
                            seat: "geschaeftsleitung",
                            decision: "approved",
                            fingerprint: email.contentFingerprint,
                          })
                        )
                      }
                    >
                      GL-Freigabe
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isPending}
                      onClick={() =>
                        run(() =>
                          decideOfferEmailAction({
                            vacancyId: panel.vacancyId,
                            seat: "geschaeftsleitung",
                            decision: "rejected",
                            reason: rejectReason,
                            fingerprint: email.contentFingerprint,
                          })
                        )
                      }
                    >
                      Ablehnen
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
