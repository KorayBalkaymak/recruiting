"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { PublicMarketplaceProfile } from "@/lib/marketplace/public-profiles";
import { formatCurrency, formatDate } from "@/lib/utils";
import { MarketplaceInterestForm } from "@/components/marketing/interest-form";

export function MarketplaceProfileCard({ profile }: { profile: PublicMarketplaceProfile }) {
  const [flipped, setFlipped] = useState(false);
  const frontRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();

  useLayoutEffect(() => {
    const node = frontRef.current;
    if (!node) return;
    const apply = () => setHeight(node.scrollHeight);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const location =
    [profile.city, profile.postalCode].filter(Boolean).join(", ") || profile.country || "Auf Anfrage";

  return (
    <div className="[perspective:1400px]" style={{ height: height ? `${height}px` : undefined }}>
      <div
        className="relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d]"
        style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
      >
        <div
          ref={frontRef}
          className="marketplace-card-face absolute inset-x-0 top-0 flex w-full flex-col gap-[0.45rem] bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-[1.1rem] py-4 [backface-visibility:hidden]"
          style={{ pointerEvents: flipped ? "none" : "auto" }}
        >
          <p className="text-[15px] font-semibold uppercase leading-tight tracking-[0.06em] text-[#E4572E]">
            {profile.desiredRole || "Profil"}
          </p>
          <h2 className="font-heading text-[1.05rem] font-normal tracking-tight text-white">
            {profile.displayName}
          </h2>
          <dl className="mt-0.5 grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] leading-4">
            <div>
              <dt className="uppercase tracking-[0.1em] text-white/55">Standort</dt>
              <dd className="mt-0.5 text-white">{location}</dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.1em] text-white/55">Stundensatz</dt>
              <dd className="mt-0.5 text-white">
                {profile.hourlyRateNet != null ? `${formatCurrency(profile.hourlyRateNet)} / Std.` : "—"}
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.1em] text-white/55">Verfügbar ab</dt>
              <dd className="mt-0.5 text-white">
                {profile.availabilityDate ? formatDate(profile.availabilityDate) : "—"}
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.1em] text-white/55">Tätigkeit</dt>
              <dd className="mt-0.5 text-white">{profile.desiredRole || "—"}</dd>
            </div>
          </dl>
          <div className="flex flex-col gap-1">
            <CardChips label="Skills" values={profile.skills} />
            <CardChips label="Schlagworte" values={profile.keywords} />
            <CardChips label="Qualifikationen" values={profile.qualifications} />
          </div>
          <div className="mt-1 flex flex-col items-stretch gap-1.5">
            {profile.hasExpose ? (
              <a
                href={`/marktplatz/${profile.id}/profil?preview=1`}
                className="inline-flex min-h-8 items-center justify-center border border-white/80 px-3 text-[11px] font-semibold uppercase tracking-[0.04em] text-white"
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
          className="absolute inset-0 overflow-y-auto overscroll-contain bg-[#E4572E] [backface-visibility:hidden] [transform:rotateY(180deg)]"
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
      <span className="uppercase tracking-[0.1em] text-white/55">{label}: </span>
      <span className="text-white">{values.length > 0 ? values.join(", ") : "—"}</span>
    </p>
  );
}
