"use client";

import { formatCurrency } from "@/lib/utils";

const RADIUS = 46;
const STROKE = 16;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function RevenueDonutChart({
  candidateShare,
  marginShare,
  currency,
}: {
  candidateShare: number;
  marginShare: number;
  currency: string;
}) {
  const total = candidateShare + marginShare || 1;
  const candidateFraction = candidateShare / total;
  const candidateDash = candidateFraction * CIRCUMFERENCE;

  return (
    <div className="flex min-w-0 flex-col items-center gap-4">
      <svg width="120" height="120" viewBox="0 0 120 120" className="shrink-0 -rotate-90">
        <circle
          cx="60"
          cy="60"
          r={RADIUS}
          fill="none"
          stroke="#FDE8E1"
          strokeWidth={STROKE}
        />
        <circle
          cx="60"
          cy="60"
          r={RADIUS}
          fill="none"
          stroke="#E4572E"
          strokeWidth={STROKE}
          strokeDasharray={`${candidateDash} ${CIRCUMFERENCE - candidateDash}`}
          strokeLinecap="butt"
        />
      </svg>
      <div className="flex w-full min-w-0 flex-col gap-2 text-[12px]">
        <LegendRow color="#E4572E" label="Kandidaten-Stundensatz" value={formatCurrency(candidateShare, currency)} />
        <LegendRow
          color="#FDE8E1"
          textColor="#E4572E"
          label="Unternehmensdeckung"
          value={formatCurrency(marginShare, currency)}
        />
      </div>
    </div>
  );
}

function LegendRow({
  color,
  textColor,
  label,
  value,
}: {
  color: string;
  textColor?: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="min-w-0 flex-1 leading-4 text-ink-muted">{label}</span>
      <span className="shrink-0 font-medium tabular-nums" style={{ color: textColor ?? "#202B38" }}>
        {value}
      </span>
    </div>
  );
}
