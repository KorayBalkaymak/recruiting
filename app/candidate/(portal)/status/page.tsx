import { requireCandidate } from "@/lib/auth";
import {
  getCandidatePortalView,
  getCandidateReviewEvents,
} from "@/lib/candidate/portal-service";
import { portalStatusLabels } from "@/lib/candidate/status-labels";
import { SubmitSuccessToast } from "@/components/candidate/submit-success-toast";

export default async function CandidateStatusPage({
  searchParams,
}: {
  searchParams: { sent?: string };
}) {
  const candidate = await requireCandidate();
  const profile = await getCandidatePortalView(candidate);
  const events = await getCandidateReviewEvents(
    { type: "candidate", user: candidate },
    candidate.candidateId
  );

  return (
    <div className="flex flex-col gap-6">
      <SubmitSuccessToast show={searchParams.sent === "1"} />
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#C85A32]">Prüfung</p>
        <h1 className="mt-2 font-heading text-[1.85rem] font-normal tracking-tight text-[#0A111B]">
          Aktueller Stand
        </h1>
        <p className="mt-2 max-w-[48ch] text-sm leading-6 text-[#0A111B]/60">
          Verlauf und Rückmeldungen zu deiner Einreichung.
        </p>
      </div>

      <div className="bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] p-6 text-white">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#C85A32]">Aktuell</p>
        <p className="mt-2 font-heading text-[1.75rem] font-normal tracking-tight">
          {profile ? portalStatusLabels[profile.status] : "Unbekannt"}
        </p>
        {profile?.reviewNote ? (
          <p className="mt-4 border-l-2 border-[#C85A32] pl-4 text-sm leading-6 text-white/80">
            {profile.reviewNote}
          </p>
        ) : null}
      </div>

      <div className="overflow-hidden border border-[#E8E4DC] bg-[#F7F4EE]">
        <div className="border-b border-[#E8E4DC] bg-white px-5 py-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
            Verlauf
          </h2>
        </div>
        <ul className="divide-y divide-[#E8E4DC]">
          {events.length === 0 ? (
            <li className="px-5 py-4 text-sm text-[#0A111B]/55">Noch keine Ereignisse.</li>
          ) : null}
          {events.map((event) => (
            <li key={event.id} className="px-5 py-4 text-sm">
              <p className="font-medium text-[#0A111B]">
                {event.fromStatus ? portalStatusLabels[event.fromStatus] : "—"} →{" "}
                {portalStatusLabels[event.toStatus]}
              </p>
              {event.note ? <p className="mt-1 text-[#0A111B]/60">{event.note}</p> : null}
              <p className="mt-1 text-xs text-[#0A111B]/45">
                {new Date(event.createdAt).toLocaleString("de-DE")}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
