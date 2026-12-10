"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { decideOfferEmailAction } from "@/app/(app)/vakanzen/offer-email-actions";
import {
  APPROVAL_TRACK_LABELS,
  OFFER_EMAIL_LIFECYCLE_LABELS,
} from "@/lib/offers/email-approval";
import type { OfferEmailPanelView, OfferInterestProfile } from "@/lib/offers/offer-email-types";
import { cn, formatCurrency, formatDate, formatDateTime, initials } from "@/lib/utils";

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
  const pip =
    status === "approved" ? "bg-emerald-400" : status === "rejected" ? "bg-red-400" : "bg-white/30";
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", pip)} />
        <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">{title}</p>
      </div>
      <p className="mt-2 text-sm text-white">{APPROVAL_TRACK_LABELS[status]}</p>
      {decidedByName ? (
        <p className="mt-1 text-xs leading-5 text-white/45">
          {decidedByName}
          {decidedAt ? ` · ${formatDateTime(decidedAt)}` : ""}
        </p>
      ) : (
        <p className="mt-1 text-xs text-white/35">Noch offen</p>
      )}
      {status === "rejected" && reason ? (
        <p className="mt-2 text-xs leading-5 text-red-300">{reason}</p>
      ) : null}
    </div>
  );
}

function ChipList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li
          key={item}
          className="border border-white/10 px-2.5 py-1 text-[11px] tracking-[-0.01em] text-white/75"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="border-t border-white/10 py-3">
      <dt className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/30">{label}</dt>
      <dd className="mt-1.5 break-words text-sm leading-6 text-white/90">{value}</dd>
    </div>
  );
}

function ProfileField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-6">
      <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/30">{label}</p>
      <div className="mt-2">{children}</div>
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
    <div className="px-5 py-6 sm:px-7 sm:py-7">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center border border-white/15 text-[13px] font-medium tracking-[0.12em] text-white">
          {initials(profile.firstName, profile.lastName) || "K"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">
              {profile.linkedToOffer ? "Profil mit Interesse" : "Weiteres Profil"}
            </span>
            {profile.publicName ? (
              <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/40">
                {profile.publicName}
              </span>
            ) : null}
          </div>
          <h3 className="mt-2 font-heading text-[1.65rem] font-normal leading-[1.08] tracking-[-0.04em] text-white">
            {name}
          </h3>
          <p className="mt-2 max-w-[36ch] text-sm leading-6 text-white/55">
            {profile.desiredRole || profile.title || "Rolle offen"}
          </p>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8">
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
        <ProfileField label="Kurzprofil">
          <p className="max-w-[52ch] whitespace-pre-wrap text-sm leading-7 text-white/80">{profile.summary}</p>
        </ProfileField>
      ) : null}
      {profile.skills.length > 0 ? (
        <ProfileField label="Skills">
          <ChipList items={profile.skills} />
        </ProfileField>
      ) : null}
      {profile.keywords.length > 0 ? (
        <ProfileField label="Schlagworte">
          <ChipList items={profile.keywords} />
        </ProfileField>
      ) : null}
      {profile.qualifications.length > 0 ? (
        <ProfileField label="Qualifikationen">
          <ChipList items={profile.qualifications} />
        </ProfileField>
      ) : null}
      {profile.industryExperience.length > 0 ? (
        <ProfileField label="Branchenerfahrung">
          <ChipList items={profile.industryExperience} />
        </ProfileField>
      ) : null}
      {profile.certificates.length > 0 ? (
        <ProfileField label="Zertifikate">
          <ChipList items={profile.certificates} />
        </ProfileField>
      ) : null}

      {profile.workHistory.length > 0 ? (
        <ProfileField label="Berufsweg">
          <ol className="relative space-y-5 border-l border-white/15 pl-4">
            {profile.workHistory.map((item, index) => (
              <li key={`${item.role}-${index}`}>
                <span className="absolute -left-[3.5px] mt-1.5 h-1.5 w-1.5 rounded-full bg-[#C85A32]" />
                <p className="text-sm font-medium tracking-[-0.01em] text-white">{item.role || "Station"}</p>
                {item.period ? <p className="mt-0.5 text-xs text-white/35">{item.period}</p> : null}
                {item.description ? (
                  <p className="mt-2 max-w-[48ch] whitespace-pre-wrap text-sm leading-6 text-white/65">
                    {item.description}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </ProfileField>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-5">
        <Link
          href={`/kandidaten/${profile.id}`}
          className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#C85A32] hover:text-white"
        >
          CRM-Profil
        </Link>
      </div>
    </div>
  );
}

function InterestProfiles({ profiles }: { profiles: OfferInterestProfile[] }) {
  if (profiles.length === 0) {
    return (
      <div className="border-t border-white/10 px-5 py-8 sm:px-7">
        <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">Kandidatenprofil</p>
        <p className="mt-3 max-w-[40ch] text-sm leading-6 text-white/50">
          Kein Profil zugeordnet. In der Anfrage den Kandidaten zum Angebot legen, dann erscheint das vollständige
          Dossier hier.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-white/10 border-t border-white/10">
      {profiles.map((profile) => (
        <FullInterestProfile key={profile.id} profile={profile} />
      ))}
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
  const canDecide =
    (panel.canDecideKam && email.kam.status === "pending") ||
    (panel.canDecideGl && email.gl.status === "pending");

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
    <article className="flex min-h-full flex-col overflow-hidden bg-white shadow-[0_18px_50px_-28px_rgba(10,19,28,0.45)]">
      <header className="relative overflow-hidden bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 bg-[#C85A32]/15 blur-3xl"
        />
        <div className="relative px-5 pb-2 pt-6 sm:px-7 sm:pt-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#C85A32]">
              {panel.companyName || "Unternehmen"}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/40">{status.label}</p>
          </div>
          <h2 className="mt-4 max-w-[28ch] font-heading text-[1.45rem] font-normal leading-[1.12] tracking-[-0.04em] sm:text-[1.7rem]">
            {email.subject}
          </h2>
          <p className="mt-3 max-w-[42ch] text-sm leading-6 text-white/50">{panel.vacancyTitle}</p>
        </div>
        <InterestProfiles profiles={panel.interestProfiles} />
      </header>

      <div className="flex flex-1 flex-col bg-[#C85A32] text-white">
        <section className="px-5 py-6 sm:px-7 sm:py-7">
          <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/55">Angebotsschreiben</p>
          <p className="mt-4 text-[15px] tracking-[-0.02em] text-white">
            {email.recipientName || "Empfänger"}
          </p>
          <p className="mt-1 break-all text-sm text-white/60">{email.recipientEmail}</p>
          {email.offerDetails ? (
            <p className="mt-5 whitespace-pre-wrap border-t border-white/15 pt-5 text-sm leading-7 text-white/90">
              {email.offerDetails}
            </p>
          ) : null}
          <div className="mt-5 max-h-56 overflow-y-auto border-t border-white/15 pt-5">
            <p className="whitespace-pre-wrap break-words text-sm leading-7 text-white/90">{email.body}</p>
          </div>
          {email.attachments.length > 0 ? (
            <p className="mt-5 text-xs leading-5 text-white/55">
              {email.attachments.map((attachment) => attachment.fileName).join(" · ")}
            </p>
          ) : null}
        </section>

        <section className="mt-auto border-t border-white/15 px-5 py-6 sm:px-7">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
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

          {canDecide ? (
            <div className="mt-6 border-t border-white/15 pt-5">
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/55">Entscheidung</p>
              <textarea
                className="mt-3 min-h-[4.5rem] w-full resize-y border border-white/20 bg-[#0a131c]/10 px-3 py-2.5 text-sm leading-6 text-white outline-none placeholder:text-white/45 focus:border-white/50"
                placeholder="Begründung bei Ablehnung"
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
              />
              {error ? <p className="mt-2 text-sm text-white">{error}</p> : null}
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                {panel.canDecideKam && email.kam.status === "pending" ? (
                  <>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => decide("kam", "approved")}
                      className="inline-flex h-11 items-center justify-center bg-[#0a131c] px-5 text-[12px] font-medium uppercase tracking-[0.14em] text-white hover:bg-[#102230] disabled:opacity-50"
                    >
                      Freigeben
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => decide("kam", "rejected")}
                      className="inline-flex h-11 items-center justify-center border border-white/35 px-5 text-[12px] font-medium uppercase tracking-[0.14em] text-white hover:bg-white/10 disabled:opacity-50"
                    >
                      Ablehnen
                    </button>
                  </>
                ) : null}
                {panel.canDecideGl && email.gl.status === "pending" ? (
                  <>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => decide("geschaeftsleitung", "approved")}
                      className="inline-flex h-11 items-center justify-center bg-[#0a131c] px-5 text-[12px] font-medium uppercase tracking-[0.14em] text-white hover:bg-[#102230] disabled:opacity-50"
                    >
                      Freigeben
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => decide("geschaeftsleitung", "rejected")}
                      className="inline-flex h-11 items-center justify-center border border-white/35 px-5 text-[12px] font-medium uppercase tracking-[0.14em] text-white hover:bg-white/10 disabled:opacity-50"
                    >
                      Ablehnen
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="mt-6 border-t border-white/15 pt-5 text-sm text-white/70">
              Ihre Entscheidung zu dieser Version liegt vor.
            </p>
          )}

          {panel.companyId ? (
            <Link
              href={`/kunden/${panel.companyId}`}
              className="mt-6 inline-flex text-[11px] font-medium uppercase tracking-[0.16em] text-white/70 hover:text-white"
            >
              Zur Anfrage
            </Link>
          ) : null}
        </section>
      </div>
    </article>
  );
}

const FREIGABE_LANES = [
  { id: "pending_approval", label: "Wartet auf Freigabe" },
  { id: "kam_approved", label: "KAM hat freigegeben" },
  { id: "gl_approved", label: "Geschäftsleitung hat freigegeben" },
  { id: "fully_approved", label: "Final freigegeben" },
] as const;

export function ApprovalQueue({ panels }: { panels: OfferEmailPanelView[] }) {
  const lanes = FREIGABE_LANES.map((lane) => ({
    ...lane,
    items: panels.filter((panel) => panel.lifecycle === lane.id),
  }));
  const firstOpen = lanes.find((lane) => lane.items.length > 0)?.id ?? null;
  const [openLane, setOpenLane] = useState<string | null>(firstOpen);
  const [openItem, setOpenItem] = useState<string | null>(null);

  if (panels.length === 0) {
    return (
      <div className="bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-6 py-16 text-center text-white">
        <p className="font-heading text-2xl tracking-[-0.04em]">Keine offenen Freigaben</p>
        <p className="mx-auto mt-3 max-w-[36ch] text-sm leading-6 text-white/50">
          Eingereichte Angebots-E-Mails erscheinen hier zur Prüfung durch KAM und Geschäftsleitung.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden border border-[#E8E4DC] bg-white">
      {lanes.map((lane) => {
        const open = openLane === lane.id;
        return (
          <section key={lane.id} className="border-b border-[#E8E4DC] last:border-b-0">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => {
                setOpenLane(open ? null : lane.id);
                setOpenItem(null);
              }}
              className="flex w-full items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5 text-left"
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">{lane.label}</p>
              <p className="text-[11px] text-[#C85A32]">{lane.items.length} sichtbar</p>
            </button>
            {open ? (
              lane.items.length === 0 ? (
                <div className="px-5 py-12 text-center">
                  <p className="text-sm font-medium text-[#0A111B]">Keine Einträge in dieser Spalte</p>
                  <p className="mt-1 text-sm text-[#0A111B]/55">Freigaben mit diesem Status erscheinen hier.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#E8E4DC]">
                  {lane.items.map((panel) => {
                    const key = panel.email?.id ?? panel.vacancyId;
                    const expanded = openItem === key;
                    const status = OFFER_EMAIL_LIFECYCLE_LABELS[panel.lifecycle];
                    return (
                      <div key={key} className="bg-white">
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => setOpenItem(expanded ? null : key)}
                          className="flex w-full items-start justify-between gap-4 px-5 py-3 text-left hover:bg-[#F7F4EE]"
                        >
                          <span className="min-w-0">
                            <span className="block font-medium text-[#0A111B]">{panel.companyName || "Unternehmen"}</span>
                            <span className="mt-0.5 block truncate text-sm text-[#0A111B]/70">
                              {panel.email?.subject || panel.vacancyTitle}
                            </span>
                            <span className="mt-0.5 block text-xs text-[#0A111B]/50">{panel.vacancyTitle}</span>
                          </span>
                          <span className="shrink-0 pt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#C85A32]">
                            {status.label}
                          </span>
                        </button>
                        {expanded ? (
                          <div className="border-t border-[#E8E4DC] bg-[#F7F4EE] p-4 sm:p-5">
                            <ApprovalCard panel={panel} />
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
