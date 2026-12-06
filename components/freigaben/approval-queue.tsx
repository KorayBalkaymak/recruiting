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
import type { OfferEmailPanelView, OfferInterestProfile } from "@/lib/offers/offer-email-types";
import { formatCurrency, formatDate, formatDateTime, initials } from "@/lib/utils";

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

function ChipList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li key={item} className="bg-white/[0.08] px-2 py-1 text-xs text-white/80">
          {item}
        </li>
      ))}
    </ul>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/35">{label}</dt>
      <dd className="mt-1 break-words text-sm text-white/90">{value}</dd>
    </div>
  );
}

function FullInterestProfile({ profile }: { profile: OfferInterestProfile }) {
  const name = `${profile.firstName} ${profile.lastName}`.trim() || "Kandidat";
  const salary =
    profile.desiredSalaryMin || profile.desiredSalaryMax
      ? `${formatCurrency(profile.desiredSalaryMin)} – ${formatCurrency(profile.desiredSalaryMax)}`
      : null;
  const place = [profile.postalCode, profile.city || profile.location, profile.country].filter(Boolean).join(" ");
  return (
    <article
      className={
        profile.linkedToOffer
          ? "border-l-[3px] border-l-[#E4572E] bg-white/[0.06] px-3 py-4 sm:px-4"
          : "border-l-[3px] border-l-white/20 bg-white/[0.03] px-3 py-4 sm:px-4"
      }
    >
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#E4572E] text-[11px] font-semibold text-white">
          {initials(profile.firstName, profile.lastName) || "K"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {profile.linkedToOffer ? (
              <span className="bg-[#E4572E] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white">
                Profil mit Interesse
              </span>
            ) : (
              <span className="bg-white/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white/60">
                Weiteres Profil
              </span>
            )}
            {profile.publicName ? (
              <span className="bg-white/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white/70">
                {profile.publicName}
              </span>
            ) : null}
          </div>
          <h3 className="mt-2 break-words text-lg font-semibold leading-snug tracking-[-0.02em] text-white">
            {name}
          </h3>
          <p className="mt-1 break-words text-sm leading-6 text-white/55">
            {profile.desiredRole || profile.title || "Rolle offen"}
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Fact label="E-Mail" value={profile.email} />
        <Fact label="Telefon" value={profile.phone} />
        <Fact label="Ort" value={place || profile.location} />
        <Fact label="Verfügbar ab" value={profile.availabilityDate ? formatDate(profile.availabilityDate) : null} />
        <Fact
          label="Stundensatz"
          value={profile.hourlyRateNet != null ? `${formatCurrency(profile.hourlyRateNet)} / Std.` : null}
        />
        <Fact label="Gehaltsvorstellung" value={salary} />
        <Fact
          label="Berufserfahrung"
          value={profile.yearsExperience != null ? `${profile.yearsExperience} Jahre` : null}
        />
      </dl>

      {profile.summary ? (
        <div className="mt-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/35">Kurzprofil</p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-white/85">{profile.summary}</p>
        </div>
      ) : null}

      {profile.skills.length > 0 ? (
        <div className="mt-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/35">Skills</p>
          <ChipList items={profile.skills} />
        </div>
      ) : null}
      {profile.keywords.length > 0 ? (
        <div className="mt-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/35">Schlagworte</p>
          <ChipList items={profile.keywords} />
        </div>
      ) : null}
      {profile.qualifications.length > 0 ? (
        <div className="mt-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/35">Qualifikationen</p>
          <ChipList items={profile.qualifications} />
        </div>
      ) : null}
      {profile.industryExperience.length > 0 ? (
        <div className="mt-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/35">Branchenerfahrung</p>
          <ChipList items={profile.industryExperience} />
        </div>
      ) : null}
      {profile.certificates.length > 0 ? (
        <div className="mt-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/35">Zertifikate</p>
          <ChipList items={profile.certificates} />
        </div>
      ) : null}

      {profile.workHistory.length > 0 ? (
        <div className="mt-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/35">Berufsweg</p>
          <ul className="mt-2 space-y-3">
            {profile.workHistory.map((item, index) => (
              <li key={`${item.role}-${index}`} className="bg-white/[0.06] p-3">
                <p className="text-sm font-medium text-white">{item.role || "Station"}</p>
                {item.period ? <p className="mt-0.5 text-xs text-white/40">{item.period}</p> : null}
                {item.description ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/75">{item.description}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          href={`/kandidaten/${profile.id}`}
          className="text-sm font-medium text-[#E4572E] underline-offset-2 hover:underline"
        >
          Komplettes CRM-Profil öffnen
        </Link>
        <Link
          href={`/kandidaten/${profile.id}/pdf`}
          target="_blank"
          className="text-sm font-medium text-white/55 underline-offset-2 hover:text-white hover:underline"
        >
          Exposé als PDF
        </Link>
      </div>
    </article>
  );
}

function InterestProfiles({ profiles }: { profiles: OfferInterestProfile[] }) {
  return (
    <section className="overflow-hidden bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-white">
      <div className="border-b border-white/10 px-3 py-3 sm:px-4">
        <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/30">Talente</p>
        <p className="mt-1 text-[13px] font-medium tracking-[-0.02em] text-white">
          Kandidatenprofil mit Interesse
        </p>
        <p className="mt-1 text-xs leading-5 text-white/40">
          Getrennt vom Angebotstext: vollständiges Profil, damit KAM und Geschäftsleitung sehen, um wen es geht.
        </p>
      </div>
      {profiles.length === 0 ? (
        <p className="px-3 py-3 text-sm text-white/45 sm:px-4">
          Kein Kandidatenprofil gefunden. Bitte in der Anfrage den Kandidaten zum Angebot zuordnen.
        </p>
      ) : (
        <div className="divide-y divide-white/10">
          {profiles.map((profile) => (
            <FullInterestProfile key={profile.id} profile={profile} />
          ))}
        </div>
      )}
    </section>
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
        <InterestProfiles profiles={panel.interestProfiles} />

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
