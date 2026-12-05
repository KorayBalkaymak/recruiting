"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { decideOfferEmailAction } from "@/app/(app)/vakanzen/offer-email-actions";
import {
  APPROVAL_TRACK_LABELS,
  OFFER_EMAIL_LIFECYCLE_LABELS,
} from "@/lib/offers/email-approval";
import type { OfferEmailPanelView } from "@/lib/offers/offer-email-types";
import { formatDateTime } from "@/lib/utils";

function Track({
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
    <div className="border border-[#E8E4DC] bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/50">{title}</p>
        <Badge variant={tone}>{APPROVAL_TRACK_LABELS[status]}</Badge>
      </div>
      {decidedByName ? (
        <p className="mt-2 text-xs text-ink">
          {decidedByName}
          {decidedAt ? ` · ${formatDateTime(decidedAt)}` : ""}
        </p>
      ) : (
        <p className="mt-2 text-xs text-ink-muted">Ausstehend</p>
      )}
      {status === "rejected" && reason ? (
        <p className="mt-2 text-xs leading-5 text-red-700">{reason}</p>
      ) : null}
    </div>
  );
}

function ApprovalCard({ panel }: { panel: OfferEmailPanelView }) {
  const email = panel.email;
  const [rejectReason, setRejectReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  if (!email) return null;
  const fingerprint = email.contentFingerprint;
  const status = OFFER_EMAIL_LIFECYCLE_LABELS[panel.lifecycle];

  function decide(seat: "kam" | "geschaeftsleitung", decision: "approved" | "rejected") {
    setError(null);
    startTransition(async () => {
      const result = await decideOfferEmailAction({
        vacancyId: panel.vacancyId,
        seat,
        decision,
        reason: rejectReason,
        fingerprint,
      });
      if ("error" in result && result.error) setError(result.error);
    });
  }

  return (
    <article className="flex min-h-full flex-col overflow-hidden border border-[#E8E4DC] bg-white">
      <div className="flex flex-col gap-3 border-b border-[#E4572E] bg-[#F7F4EE] px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div className="min-w-0">
          <p className="break-words text-[11px] font-medium uppercase tracking-[0.16em] text-[#E4572E]">
            {panel.companyName || "Unternehmen"}
          </p>
          <h2 className="mt-1 break-words text-base font-semibold leading-snug text-ink">{email.subject}</h2>
          <p className="mt-1 break-words text-sm leading-5 text-ink-muted">{panel.vacancyTitle}</p>
        </div>
        <Badge className="w-fit max-w-full shrink-0 whitespace-normal" variant={status.variant}>
          {status.label}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
        <dl className="grid gap-3 text-sm">
          <div>
            <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Empfänger</dt>
            <dd className="mt-1 break-words text-ink">
              {email.recipientName ? `${email.recipientName} · ` : ""}
              <span className="break-all">{email.recipientEmail}</span>
            </dd>
          </div>
          {email.offerDetails ? (
            <div>
              <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Konditionen</dt>
              <dd className="mt-1 whitespace-pre-wrap text-ink">{email.offerDetails}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">E-Mail-Text</dt>
            <dd className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-6 text-ink">
              {email.body}
            </dd>
          </div>
          {email.attachments.length > 0 ? (
            <div>
              <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Anhänge</dt>
              <dd className="mt-1 text-sm text-ink">
                {email.attachments.map((attachment) => attachment.fileName).join(", ")}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Track
            title="KAM"
            status={email.kam.status}
            decidedByName={email.kam.decidedByName}
            decidedAt={email.kam.decidedAt}
            reason={email.kam.reason}
          />
          <Track
            title="Geschäftsleitung"
            status={email.gl.status}
            decidedByName={email.gl.decidedByName}
            decidedAt={email.gl.decidedAt}
            reason={email.gl.reason}
          />
        </div>

        {(panel.canDecideKam && email.kam.status === "pending") ||
        (panel.canDecideGl && email.gl.status === "pending") ? (
          <div className="border border-[#E8E4DC] bg-[#F7F4EE] p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
              Ihre Entscheidung
            </p>
            <Textarea
              className="mt-3 min-h-16"
              placeholder="Begründung bei Ablehnung (Pflicht)"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
            />
            {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {panel.canDecideKam && email.kam.status === "pending" ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="w-full sm:w-auto"
                    disabled={isPending}
                    onClick={() => decide("kam", "approved")}
                  >
                    Freigeben
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="w-full sm:w-auto"
                    variant="destructive"
                    disabled={isPending}
                    onClick={() => decide("kam", "rejected")}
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
                    className="w-full sm:w-auto"
                    disabled={isPending}
                    onClick={() => decide("geschaeftsleitung", "approved")}
                  >
                    Freigeben
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="w-full sm:w-auto"
                    variant="destructive"
                    disabled={isPending}
                    onClick={() => decide("geschaeftsleitung", "rejected")}
                  >
                    Ablehnen
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">Für diese Version liegt Ihre Entscheidung bereits vor.</p>
        )}
      </div>

      {panel.companyId ? (
        <div className="border-t border-[#E8E4DC] px-5 py-3">
          <Link href={`/kunden/${panel.companyId}`} className="text-xs font-medium text-[#E4572E] hover:underline">
            Zur Anfrage
          </Link>
        </div>
      ) : null}
    </article>
  );
}

export function ApprovalQueue({ panels }: { panels: OfferEmailPanelView[] }) {
  if (panels.length === 0) {
    return (
      <div className="border border-[#E8E4DC] bg-white px-5 py-16 text-center">
        <p className="text-sm font-medium text-ink">Keine offenen Freigaben</p>
        <p className="mt-1 text-sm text-ink-muted">Eingereichte Angebots-E-Mails erscheinen hier nebeneinander.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
      {panels.map((panel) => (
        <ApprovalCard key={panel.email?.id ?? panel.vacancyId} panel={panel} />
      ))}
    </div>
  );
}
