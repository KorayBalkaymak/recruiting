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
          className="marketplace-card-face absolute inset-x-0 top-0 flex w-full flex-col gap-3 border border-[#E8E4DC] bg-[#F7F4EE] px-4 py-4 [backface-visibility:hidden]"
          style={{ pointerEvents: flipped ? "none" : "auto" }}
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#E4572E]">
            {profile.desiredRole || "Profil"}
          </p>
          <h2 className="font-heading text-[1.35rem] font-normal leading-[1.1] tracking-tight text-[#0A111B]">
            {profile.displayName}
          </h2>
          <dl className="grid grid-cols-2 gap-2">
            <Fact label="Standort" value={location} />
            <Fact
              label="Stundensatz"
              value={profile.hourlyRateNet != null ? `${formatCurrency(profile.hourlyRateNet)} / Std.` : "—"}
            />
            <Fact
              label="Verfügbar ab"
              value={profile.availabilityDate ? formatDate(profile.availabilityDate) : "—"}
            />
            <Fact label="Tätigkeit" value={profile.desiredRole || "—"} />
          </dl>
          <div className="flex flex-col gap-2">
            <CardChips label="Skills" values={profile.skills} />
            <CardChips label="Schlagworte" values={profile.keywords} />
            <CardChips label="Qualifikationen" values={profile.qualifications} />
          </div>
          <div className="mt-1 flex flex-col items-stretch gap-2">
            {profile.hasExpose ? (
              <a
                href={`/marktplatz/${profile.id}/profil?preview=1`}
                className="inline-flex min-h-9 items-center justify-center border border-[#0A111B] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A111B] hover:bg-[#0A111B] hover:text-white"
              >
                Profil öffnen
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setFlipped(true)}
              className="inline-flex min-h-9 items-center justify-center bg-[#E4572E] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26]"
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

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[#E8E4DC] bg-white px-2 py-1.5">
      <dt className="text-[9px] font-medium uppercase tracking-[0.12em] text-[#0A111B]/50">{label}</dt>
      <dd className="mt-0.5 text-[11px] leading-4 text-[#0A111B]">{value}</dd>
    </div>
  );
}

function CardChips({ label, values }: { label: string; values: string[] }) {
  return (
    <div>
      <p className="text-[9px] font-medium uppercase tracking-[0.12em] text-[#0A111B]/50">{label}</p>
      <p className="mt-0.5 text-[11px] leading-4 text-[#0A111B]">
        {values.length > 0 ? values.join(" · ") : "—"}
      </p>
    </div>
  );
}
