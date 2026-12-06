import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Calendar, MapPin } from "lucide-react";
import { candidateStatusLabels } from "@/lib/labels";
import {
  claimStatusLabel,
  MISSING_DOCUMENTS_TAB,
  recruiterInactivity,
} from "@/lib/candidate/recruiter-workflow";
import { cn, formatCurrency, formatDate, formatDateTime, initials } from "@/lib/utils";
import type { CandidateListItem } from "@/lib/queries/candidates";

export function CandidateTable({
  candidates,
  tab,
  inverted = false,
}: {
  candidates: CandidateListItem[];
  tab: string;
  inverted?: boolean;
}) {
  const missingDocs = tab === MISSING_DOCUMENTS_TAB;

  if (candidates.length === 0) {
    return (
      <div className="px-6 py-20 text-center">
        <p
          className={
            inverted
              ? "text-[11px] font-medium uppercase tracking-[0.18em] text-white/80"
              : "text-[11px] font-medium uppercase tracking-[0.18em] text-[#C85A32]"
          }
        >
          Pipeline
        </p>
        <p className={inverted ? "mt-2 text-lg font-medium tracking-tight text-white" : "mt-2 text-lg font-medium tracking-tight text-ink"}>
          Keine Kandidaten in dieser Ansicht
        </p>
        <p
          className={
            inverted
              ? "mx-auto mt-2 max-w-[36ch] text-sm leading-6 text-white/75"
              : "mx-auto mt-2 max-w-[36ch] text-sm leading-6 text-ink-muted"
          }
        >
          {missingDocs
            ? "Registrierte Kandidaten ohne hochgeladenen Lebenslauf erscheinen hier."
            : "Neue Profile landen hier, sobald sie angelegt oder aus dem Portal eingereicht werden."}
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-1 p-1.5 sm:p-2">
      {candidates.map((candidate) => {
        const statusInfo = candidateStatusLabels[candidate.status];
        const portalApproved = candidate.portal_status === "approved";
        const inactivity = recruiterInactivity(candidate.last_recruiter_action_at, new Date(), {
          portalStatus: candidate.portal_status,
        });
        return (
          <li key={candidate.id}>
            <Link
              href={`/kandidaten/${candidate.id}`}
              className={cn(
                "group grid grid-cols-1 items-center gap-2 rounded-md px-2.5 py-1.5 transition-colors sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)_auto] lg:grid-cols-[minmax(0,1.5fr)_128px_132px_118px_minmax(0,0.9fr)_24px]",
                inverted
                  ? "border border-white/10 bg-white/[0.04] hover:bg-white/[0.08]"
                  : "border border-[#E8E4DC] bg-white hover:border-[#C85A32]"
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold tracking-wide text-white",
                    inverted
                      ? "bg-white/10"
                      : "bg-[linear-gradient(165deg,#0a131c_0%,#1c3d50_100%)]"
                  )}
                >
                  {initials(candidate.first_name, candidate.last_name)}
                </span>
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "truncate text-sm font-medium tracking-tight",
                        inverted ? "text-white" : "text-ink"
                      )}
                    >
                      {candidate.first_name} {candidate.last_name}
                    </span>
                    {inactivity.stale ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-[#C85A32]">
                        <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                        {inactivity.label}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "block truncate text-[11px]",
                      inverted ? "text-white/55" : "text-ink-muted"
                    )}
                  >
                    {candidate.anonymized_title ?? "Titel folgt im Exposé"}
                  </span>
                </span>
              </span>

              <span className={cn("flex items-center gap-1 text-xs", inverted ? "text-white/80" : "text-ink")}>
                {missingDocs ? (
                  <span className={cn("truncate", inverted ? "text-white/55" : "text-ink-muted")}>
                    {candidate.email ?? "Keine E-Mail"}
                  </span>
                ) : (
                  <>
                    <MapPin
                      className={cn("h-3 w-3 shrink-0", inverted ? "text-[#C85A32]" : "text-[#C85A32]")}
                      strokeWidth={1.75}
                    />
                    <span className="truncate">{candidate.location ?? "Standort offen"}</span>
                  </>
                )}
              </span>

              <span className="justify-self-start">
                <span
                  className={cn(
                    "inline-flex px-2 py-0.5 text-[10px] font-medium",
                    portalApproved
                      ? "bg-[#C85A32] text-white"
                      : inverted
                        ? "bg-white/10 text-white"
                        : "bg-[#0a131c] text-white"
                  )}
                >
                  {portalApproved ? "Freigegeben" : statusInfo.label}
                </span>
              </span>

              {missingDocs ? (
                <span className={cn("text-xs", inverted ? "text-white/55" : "text-ink-muted")}>
                  {formatDate(candidate.created_at)}
                </span>
              ) : (
                <>
                  <span
                    className={cn(
                      "text-xs font-medium tabular-nums",
                      inverted ? "text-white" : "text-ink"
                    )}
                  >
                    {candidate.hourly_rate_net ? `${formatCurrency(candidate.hourly_rate_net)}` : "Satz offen"}
                  </span>
                  <span
                    className={cn(
                      "hidden items-center gap-1 text-xs lg:flex",
                      inverted ? "text-white/55" : "text-ink-muted"
                    )}
                  >
                    <Calendar
                      className={cn("h-3 w-3", "text-[#C85A32]")}
                      strokeWidth={1.75}
                    />
                    {candidate.availability_date ? formatDate(candidate.availability_date) : "Datum offen"}
                  </span>
                </>
              )}

              <span className="hidden min-w-0 lg:block">
                <span className={cn("block truncate text-xs", inverted ? "text-white" : "text-ink")}>
                  {candidate.claimed_by
                    ? claimStatusLabel(candidate.claimed_by.full_name)
                    : candidate.assigned_recruiter?.full_name ?? "Noch unbesetzt"}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block truncate text-[11px]",
                    inverted ? "text-white/45" : "text-ink-muted"
                  )}
                >
                  {formatDateTime(candidate.last_recruiter_action_at)}
                </span>
              </span>

              <span
                className={cn(
                  "hidden h-6 w-6 items-center justify-center rounded-full transition-colors group-hover:bg-[#C85A32] group-hover:text-white lg:flex",
                  inverted ? "bg-white/10 text-white" : "bg-[#0a131c] text-white"
                )}
              >
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
