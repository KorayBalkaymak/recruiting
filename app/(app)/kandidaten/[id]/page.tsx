import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { getCandidateById } from "@/lib/queries/candidates";
import { ProfileEditor } from "@/components/kandidaten/profile-editor";
import { PortalSubmissionPanel } from "@/components/kandidaten/portal-submission-panel";
import { CandidateStatusSelect } from "@/components/kandidaten/status-select";
import { CandidateClaimActions } from "@/components/kandidaten/claim-actions";
import { Badge } from "@/components/ui/badge";
import { submissionStatusLabels } from "@/lib/labels";
import { recruiterInactivity } from "@/lib/candidate/recruiter-workflow";
import { requireCrmStaff } from "@/lib/auth/crm-access";
import { canManageUsers } from "@/lib/auth/roles";
import { getPortalProfileForStaff } from "@/lib/candidate/portal-service";
import { getStaffOriginalDocumentMeta } from "@/lib/candidate/cv-upload";
import { readStoredPublicName } from "@/lib/marketplace/public-profiles";
import { formatCurrency, formatDateTime, initials } from "@/lib/utils";

export default async function CandidateDetailPage({ params }: { params: { id: string } }) {
  const staff = await requireCrmStaff();
  const candidate = await getCandidateById(params.id);
  const [portal, cvMeta, certificateMeta, exposeMeta] = await Promise.all([
    getPortalProfileForStaff(staff, params.id),
    getStaffOriginalDocumentMeta(staff, params.id, "cv").catch(() => null),
    getStaffOriginalDocumentMeta(staff, params.id, "certificate").catch(() => null),
    getStaffOriginalDocumentMeta(staff, params.id, "expose").catch(() => null),
  ]);
  const inactivity = recruiterInactivity(candidate.last_recruiter_action_at, new Date(), {
    portalStatus: portal?.status ?? null,
  });
  const claimedBy = candidate.claimed_by ?? null;

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/kandidaten"
        className="flex items-center gap-1.5 text-sm text-[#0A111B]/55 hover:text-[#0A111B]"
      >
        <ArrowLeft className="h-4 w-4" />
        Zurück zur Kandidatenliste
      </Link>

      <section className="relative overflow-hidden rounded-[1.35rem] border border-[#E8E4DC] bg-[#F7F4EE] px-6 py-6 text-[#0A111B] sm:px-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-white/80 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-sm font-semibold text-white">
              {initials(candidate.first_name, candidate.last_name)}
            </span>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E4572E]">
                Internes Profil
              </p>
              <h1 className="mt-2 text-[clamp(1.65rem,3vw,2.35rem)] font-normal leading-[1.05] tracking-[-0.04em]">
                {candidate.first_name} {candidate.last_name}
              </h1>
              <p className="mt-2 text-sm leading-6 text-[#0A111B]/65">
                {candidate.location ?? "Standort unbekannt"} ·{" "}
                {candidate.hourly_rate_net
                  ? `${formatCurrency(candidate.hourly_rate_net)} / Std.`
                  : "Stundensatz offen"}
              </p>
              {inactivity.stale ? (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#E4572E]">
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
                  {inactivity.label}
                  <span className="font-normal text-[#0A111B]/50">
                    · letzte Bearbeitung {formatDateTime(candidate.last_recruiter_action_at)}
                  </span>
                </p>
              ) : (
                <p className="mt-2 text-xs text-[#0A111B]/50">
                  {portal?.status === "approved"
                    ? "Im Kandidatenportal / Marktplatz freigegeben"
                    : `Letzte Recruiter-Bearbeitung ${formatDateTime(candidate.last_recruiter_action_at)}`}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-3 sm:items-end">
            <CandidateStatusSelect candidateId={candidate.id} status={candidate.status} />
            <CandidateClaimActions
              candidateId={candidate.id}
              currentUserId={staff.id}
              canForceRelease={canManageUsers(staff.role)}
              claimedBy={claimedBy}
            />
          </div>
        </div>
      </section>

      <PortalSubmissionPanel
        profile={portal}
        cvFileName={cvMeta?.fileName ?? null}
        cvMimeType={cvMeta?.mimeType ?? null}
        certificateFileName={certificateMeta?.fileName ?? null}
        certificateMimeType={certificateMeta?.mimeType ?? null}
      />

      <ProfileEditor
        candidateId={candidate.id}
        initialTitle={candidate.anonymized_title}
        portalStatus={portal?.status ?? null}
        exposeFileName={exposeMeta?.fileName ?? null}
        initialPublicName={readStoredPublicName(candidate.anonymized_profile)}
        facts={
          portal
            ? {
                desiredRole: portal.desiredRole,
                city: portal.city,
                postalCode: portal.postalCode,
                hourlyRateNet: portal.hourlyRateNet,
                availabilityDate: portal.availabilityDate,
                skills: portal.skills,
                keywords: portal.keywords,
                qualifications: portal.qualifications,
              }
            : null
        }
      />

      <div className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="border-b border-[#E8E4DC] px-5 py-3.5">
          <h2 className="text-sm font-medium tracking-tight text-[#0A111B]">Einreichungen</h2>
        </div>
        {(!candidate.submissions || candidate.submissions.length === 0) ? (
          <p className="px-5 py-6 text-sm text-[#0A111B]/55">
            Dieser Kandidat wurde noch auf keine Vakanz eingereicht.
          </p>
        ) : (
          <ul className="divide-y divide-[#E8E4DC]">
            {candidate.submissions.map((submission: { id: string; match_score?: number | null; status: string; vacancy?: { id: string; title?: string | null } | null }) => (
              <li key={submission.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <Link href={`/vakanzen/${submission.vacancy?.id}`} className="text-[#0A111B] hover:text-[#E4572E]">
                  {submission.vacancy?.title ?? "Unbekannte Vakanz"}
                </Link>
                <div className="flex items-center gap-3">
                  {submission.match_score != null && (
                    <span className="text-xs text-[#0A111B]/50">Match: {submission.match_score}%</span>
                  )}
                  <Badge variant="neutral">
                    {submissionStatusLabels[submission.status] ?? submission.status}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
