"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { PublicMarketplaceProfile } from "@/lib/marketplace/public-profiles";
import { formatCurrency, formatDate } from "@/lib/utils";
import { MarketplaceInterestForm } from "@/components/marketing/interest-form";

export function MarketplaceProfileCard({ profile }: { profile: PublicMarketplaceProfile }) {
  const [flipped, setFlipped] = useState(false);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();

  useLayoutEffect(() => {
    const node = flipped ? backRef.current : frontRef.current;
    if (!node) return;
    const apply = () => setHeight(node.scrollHeight);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [flipped]);

  const location =
    [profile.city, profile.postalCode].filter(Boolean).join(", ") || profile.country || "Auf Anfrage";

  return (
    <div
      className="transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [perspective:1400px]"
      style={{ height: height ? `${height}px` : undefined }}
    >
      <div
        className="relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d]"
        style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
      >
        <div
          ref={frontRef}
          className="landing-mandate-card marketplace-card-face absolute inset-x-0 top-0 w-full [backface-visibility:hidden]"
          style={{ pointerEvents: flipped ? "none" : "auto" }}
        >
          <p className="landing-gold text-[10px] font-medium uppercase tracking-[0.14em]">
            {profile.desiredRole || "Profil"}
          </p>
          <h2 className="landing-ink font-heading text-[1.05rem] font-normal tracking-tight">
            {profile.displayName}
          </h2>
          <dl className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] leading-4">
            <div>
              <dt className="uppercase tracking-[0.1em] text-ink-muted">Standort</dt>
              <dd className="mt-0.5 text-ink">{location}</dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.1em] text-ink-muted">Stundensatz</dt>
              <dd className="mt-0.5 text-ink">
                {profile.hourlyRateNet != null ? `${formatCurrency(profile.hourlyRateNet)} / Std.` : "—"}
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.1em] text-ink-muted">Verfügbar ab</dt>
              <dd className="mt-0.5 text-ink">
                {profile.availabilityDate ? formatDate(profile.availabilityDate) : "—"}
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.1em] text-ink-muted">Tätigkeit</dt>
              <dd className="mt-0.5 text-ink">{profile.desiredRole || "—"}</dd>
            </div>
          </dl>
          <div className="mt-1.5 flex flex-col gap-1">
            <CardChips label="Skills" values={profile.skills} />
            <CardChips label="Schlagworte" values={profile.keywords} />
            <CardChips label="Qualifikationen" values={profile.qualifications} />
          </div>
          <div className="mt-2.5 flex flex-col items-stretch gap-1.5">
            {profile.hasExpose ? (
              <a
                href={`/marktplatz/${profile.id}/profil?preview=1`}
                className="inline-flex min-h-8 items-center justify-center border border-navy px-3 text-[11px] font-semibold uppercase tracking-[0.04em] text-navy"
              >
                Profil öffnen
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setFlipped(true)}
              className="landing-cta inline-flex min-h-8 px-3 py-2 text-[11px]"
            >
              Interesse
            </button>
          </div>
        </div>

        <div
          ref={backRef}
          className="absolute inset-x-0 top-0 w-full overflow-hidden border border-[#E4572E] bg-[#E4572E] [backface-visibility:hidden] [transform:rotateY(180deg)]"
          style={{ pointerEvents: flipped ? "auto" : "none" }}
        >
          <MarketplaceInterestForm
            variant="card"
            candidateId={profile.id}
            displayName={profile.displayName}
            roleLine={
              [profile.desiredRole, profile.city, profile.country].filter(Boolean).join(" · ") ||
              undefined
            }
            onBack={() => setFlipped(false)}
          />
        </div>
      </div>
    </div>
  );
}

function CardChips({ label, values }: { label: string; values: string[] }) {
  return (
    <p className="text-[11px] leading-4">
      <span className="uppercase tracking-[0.1em] text-ink-muted">{label}: </span>
      <span className="text-ink">{values.length > 0 ? values.join(", ") : "—"}</span>
    </p>
  );
}
