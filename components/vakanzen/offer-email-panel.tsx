"use client";

import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Paperclip, Send, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  saveOfferEmailDraftAction,
  sendOfferEmailAction,
  submitOfferEmailAction,
} from "@/app/(app)/vakanzen/offer-email-actions";
import {
  OFFER_EMAIL_LIFECYCLE_LABELS,
  type OfferEmailLifecycle,
} from "@/lib/offers/email-approval";
import {
  defaultOfferDetailsFromRate,
  defaultOfferEmailBodyText,
} from "@/lib/offers/billing-rate-offer";
import type { OfferEmailPanelView } from "@/lib/offers/offer-email-types";
import { EmbeddedRateCalculator } from "@/components/rechner/embedded-rate-calculator";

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

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-[#E8E4DC] px-5 py-2.5">
      <span className="w-16 shrink-0 text-xs font-medium uppercase tracking-[0.12em] text-[#0A111B]/45">
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function OfferEmailPanel({
  panel,
  variant = "card",
}: {
  panel: OfferEmailPanelView;
  variant?: "card" | "cta";
}) {
  const router = useRouter();
  const email = panel.email;
  const lifecycle = panel.lifecycle as OfferEmailLifecycle;
  const status = OFFER_EMAIL_LIFECYCLE_LABELS[lifecycle];
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState(email?.recipientEmail ?? panel.contactEmail);
  const [recipientName, setRecipientName] = useState(email?.recipientName ?? panel.contactName);
  const [subject, setSubject] = useState(
    email?.subject ?? (panel.vacancyTitle ? `Angebot: ${panel.vacancyTitle}` : "")
  );
  const [body, setBody] = useState(
    email?.body ??
      defaultOfferEmailBodyText({
        contactName: panel.contactName,
        vacancyTitle: panel.vacancyTitle,
        billingRate: panel.billingRate,
        senderName: panel.senderName,
      })
  );
  const [offerDetails, setOfferDetails] = useState(
    email?.offerDetails ?? defaultOfferDetailsFromRate(panel.billingRate)
  );
  const [candidateId, setCandidateId] = useState<string | null>(
    email?.candidateId ?? panel.candidates[0]?.id ?? null
  );
  const [offerCalculationId, setOfferCalculationId] = useState(email?.offerCalculationId ?? null);
  const [calculatorPdf, setCalculatorPdf] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    contentBase64: string;
  } | null>(null);
  const [files, setFiles] = useState<FileList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const sent = Boolean(email?.sentAt);
  const approved = lifecycle === "fully_approved";
  const waiting = lifecycle === "pending_approval";
  const candidateBlocked = panel.candidateDispatchBlocked;
  const locked = sent || approved || waiting || !panel.canEdit;
  const readyToSend = approved && Boolean(email) && !sent && !candidateBlocked;
  const messageBody = offerDetails.trim()
    ? `${body.trim()}\n\n---\nAngebotsdetails:\n${offerDetails.trim()}`
    : body;
  const calculatorCandidates = useMemo(() => {
    const byId = new Map(
      panel.interestProfiles.map((profile) => [
        profile.id,
        {
          id: profile.id,
          label: `${profile.firstName} ${profile.lastName}`.trim() || profile.publicName || "Kandidat",
          hourlyRateNet: profile.hourlyRateNet,
        },
      ])
    );
    for (const item of panel.candidates) {
      if (!byId.has(item.id)) byId.set(item.id, { id: item.id, label: item.label, hourlyRateNet: null });
    }
    return [...byId.values()];
  }, [panel.candidates, panel.interestProfiles]);
  const attachmentNames = [
    ...(email?.attachments.map((item) => item.fileName) ?? []),
    ...(calculatorPdf ? [calculatorPdf.fileName] : []),
    ...(files ? Array.from(files).map((file) => file.name) : []),
  ];

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  const draft = useMemo(
    () => ({
      vacancyId: panel.vacancyId,
      recipientEmail,
      recipientName,
      subject,
      body,
      offerDetails,
      candidateId,
      offerCalculationId,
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
    const uploaded = files?.length
      ? await Promise.all(Array.from(files).map((file) => fileToAttachment(file)))
      : [];
    const attachments = [...(calculatorPdf ? [calculatorPdf] : []), ...uploaded];
    return { ...draft, attachments: attachments.length > 0 ? attachments : undefined };
  }

  function run(action: () => Promise<{ error?: string } | { ok: true }>, closeOnOk = false) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if ("error" in result && result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
      if (closeOnOk) setOpen(false);
    });
  }

  function openWindow() {
    setError(null);
    setOpen(true);
  }

  const composer = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-email-title"
      className="relative flex max-h-[92vh] w-full max-w-[44rem] flex-col overflow-hidden rounded-sm border border-[#D6D1C7] bg-white shadow-[0_24px_80px_rgba(10,17,27,0.28)]"
    >
      <div className="flex items-center justify-between bg-[#0A111B] px-4 py-3 text-white">
        <div>
          <h2 id="offer-email-title" className="text-sm font-semibold">
            Neue Nachricht
          </h2>
          <p className="mt-0.5 text-xs text-white/65">
            {subject || "Angebots-E-Mail"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={status.variant}>{status.label}</Badge>
          <button
            type="button"
            className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
            onClick={() => setOpen(false)}
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Schließen</span>
          </button>
        </div>
      </div>

      <FieldRow label="Von">
        <p className="truncate text-sm text-ink">
          {panel.senderName}
          {panel.senderEmail ? ` <${panel.senderEmail}>` : ""}
        </p>
      </FieldRow>
      <FieldRow label="An">
        {locked ? (
          <p className="truncate text-sm text-ink">
            {recipientName ? `${recipientName} · ` : ""}
            {recipientEmail || "keine Adresse"}
          </p>
        ) : (
          <input
            className="h-8 w-full bg-transparent text-sm text-ink outline-none"
            value={recipientEmail}
            onChange={(event) => setRecipientEmail(event.target.value)}
            type="email"
            placeholder="kunde@firma.de"
          />
        )}
      </FieldRow>
      <FieldRow label="Betreff">
        {locked ? (
          <p className="truncate text-sm text-ink">{subject || "—"}</p>
        ) : (
          <input
            className="h-8 w-full bg-transparent text-sm text-ink outline-none"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Betreff"
          />
        )}
      </FieldRow>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {locked ? (
          <pre className="whitespace-pre-wrap font-sans text-sm leading-6 text-ink">{messageBody}</pre>
        ) : (
          <div className="flex flex-col gap-3">
            <EmbeddedRateCalculator
              vacancyId={panel.vacancyId}
              companyId={panel.companyId}
              requestedRate={panel.billingRate}
              initialLocation={panel.assignmentLocation}
              initialDurationMonths={panel.assignmentDurationMonths}
              candidates={calculatorCandidates}
              onApplied={({ offerDetails: nextDetails, bodyUpdater, candidateId: nextCandidate, offerCalculationId: nextCalc, pdf }) => {
                setOfferDetails(nextDetails);
                setBody((current) => bodyUpdater(current));
                setCandidateId(nextCandidate);
                setOfferCalculationId(nextCalc);
                setCalculatorPdf(pdf ?? null);
              }}
            />
            <textarea
              className="min-h-40 w-full resize-y bg-transparent text-sm leading-6 text-ink outline-none"
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#0A111B]/45">
                Angebot — Verrechnungssatz
              </span>
              <textarea
                className="min-h-24 w-full resize-y border border-[#E8E4DC] bg-[#F7F4EE] px-3 py-2 text-sm leading-6 text-ink outline-none"
                value={offerDetails}
                onChange={(event) => setOfferDetails(event.target.value)}
                placeholder="Angebot&#10;Verrechnungssatz: …"
              />
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-[#C85A32]">
              <Paperclip className="h-4 w-4" />
              Anhang hinzufügen
              <input
                className="hidden"
                type="file"
                multiple
                onChange={(event) => setFiles(event.target.files)}
              />
            </label>
          </div>
        )}
        {attachmentNames.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {attachmentNames.map((name) => (
              <li
                key={name}
                className="inline-flex items-center gap-1.5 border border-[#E8E4DC] bg-[#F7F4EE] px-2 py-1 text-xs text-ink"
              >
                <Paperclip className="h-3 w-3" />
                {name}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E4DC] bg-[#F7F4EE] px-5 py-3">
        <div className="min-w-0 text-sm">
          {error ? <p className="text-red-700">{error}</p> : null}
          {!error && !panel.mailReady && !sent ? (
            <p className="text-red-700">
              Echter Versand ist nicht eingerichtet (RESEND_API_KEY / verifizierte EMAIL_FROM-Domain).
            </p>
          ) : null}
          {waiting ? (
            <p className="text-ink-muted">Freigabe durch KAM oder Geschäftsleitung steht noch aus.</p>
          ) : null}
          {approved && !sent && panel.mailReady ? (
            <p className="text-ink-muted">Freigegeben — Senden schickt die Mail wirklich an {recipientEmail}.</p>
          ) : null}
          {sent ? (
            <p className="text-ink">
              An Resend übergeben{email?.resendId ? ` (ID ${email.resendId})` : ""}. Keine erneute
              Freigabe.
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!sent && !locked && panel.canEdit ? (
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={() => run(async () => saveOfferEmailDraftAction(await withAttachments()))}
            >
              Entwurf
            </Button>
          ) : null}
          {!sent && !approved && !waiting && !candidateBlocked && panel.canSubmit ? (
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={() => run(async () => submitOfferEmailAction(await withAttachments()))}
            >
              Zur Freigabe einreichen
            </Button>
          ) : null}
          {readyToSend ? (
            <Button
              type="button"
              className="min-h-10 bg-[#C85A32] px-5 text-white hover:bg-[#B04E2B] hover:text-white"
              disabled={isPending}
              onClick={() =>
                run(
                  () =>
                    sendOfferEmailAction({
                      vacancyId: panel.vacancyId,
                      fingerprint: email!.contentFingerprint,
                    }),
                  true
                )
              }
            >
              <Send className="h-4 w-4" />
              Senden
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );

  const windowUi =
    open && mounted
      ? createPortal(
          <div className="fixed inset-0 z-[200] flex items-end justify-center p-3 sm:items-center sm:p-6">
            <button
              type="button"
              aria-label="Schließen"
              className="absolute inset-0 bg-[#0A111B]/55"
              onClick={() => setOpen(false)}
            />
            {composer}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {variant === "cta" ? (
        <button
          type="button"
          className="inline-flex min-h-11 items-center justify-center bg-white px-4 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#C85A32]"
          onClick={openWindow}
        >
          {sent
            ? "Nachricht ansehen"
            : waiting || candidateBlocked
              ? "Nachricht ansehen"
              : readyToSend
                ? "Angebot per Mail senden"
                : "E-Mail-Antwort erstellen"}
        </button>
      ) : (
        <section className="crm-panel overflow-hidden">
          <div className="flex flex-col gap-3 bg-[#F7F4EE] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#C85A32]">
                Angebot per Mail senden
              </p>
              <h2 className="mt-1 text-base font-semibold text-ink">Nachricht an die Anfrage</h2>
              <p className="mt-1 max-w-[46ch] text-sm text-ink-muted">
                {sent
                  ? `Versendet an ${email?.recipientEmail}.`
                  : `Öffnet das E-Mail-Fenster an ${recipientEmail || panel.contactEmail || "die Anfrage-Adresse"}.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={status.variant}>{status.label}</Badge>
              <Button type="button" className="min-h-11" onClick={openWindow}>
                {sent ? "Nachricht ansehen" : "E-Mail-Antwort erstellen"}
              </Button>
            </div>
          </div>
        </section>
      )}
      {windowUi}
    </>
  );
}
