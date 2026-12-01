import { portalStatusLabels } from "@/lib/candidate/status-labels";
import type { CandidatePortalView } from "@/lib/candidate/portal-service";
import { DocumentPreview } from "@/components/kandidaten/document-preview";
import { formatCurrency, formatDate } from "@/lib/utils";

export function PortalSubmissionPanel({
  profile,
  cvFileName,
  cvMimeType,
  certificateFileName,
  certificateMimeType,
}: {
  profile: CandidatePortalView | null;
  cvFileName: string | null;
  cvMimeType?: string | null;
  certificateFileName: string | null;
  certificateMimeType?: string | null;
}) {
  if (!profile) {
    return (
      <section className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-6 py-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#E4572E]">
            Portal-Einreichung
          </p>
          <h2 className="mt-2 text-[1.35rem] font-normal tracking-tight text-white">
            Vom Kandidaten eingereicht
          </h2>
        </div>
        <p className="px-6 py-8 text-sm text-[#0A111B]/65">
          Zu diesem Datensatz gibt es noch keine Portal-Einreichung.
        </p>
      </section>
    );
  }

  const id = profile.candidateId;

  return (
    <section className="overflow-hidden border border-[#E8E4DC] bg-white">
      <div className="flex flex-wrap items-end justify-between gap-4 bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-6 py-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#E4572E]">
            Portal-Einreichung
          </p>
          <h2 className="mt-2 text-[1.35rem] font-normal tracking-tight text-white">
            Vom Kandidaten eingereicht
          </h2>
          <p className="mt-1 text-[12px] text-white/55">
            Originalangaben und Dateien aus dem Kandidatenportal.
          </p>
        </div>
        <span className="bg-[#E4572E] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">
          {portalStatusLabels[profile.status]}
        </span>
      </div>

      <div className="flex flex-col gap-6 p-5 sm:p-6">
        <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Meta label="Tätigkeit" value={profile.desiredRole} />
          <Meta
            label="Standort"
            value={[profile.city, profile.postalCode].filter(Boolean).join(", ") || null}
          />
          <Meta
            label="Stundensatz (netto)"
            value={profile.hourlyRateNet != null ? `${formatCurrency(profile.hourlyRateNet)} / Std.` : null}
          />
          <Meta
            label="Verfügbar ab"
            value={profile.availabilityDate ? formatDate(profile.availabilityDate) : null}
          />
        </dl>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
            Kurzprofil
          </p>
          <p className="mt-2 max-w-[72ch] whitespace-pre-wrap text-sm leading-6 text-[#0A111B]">
            {profile.summary?.trim() || "Kein Kurztext hinterlegt."}
          </p>
        </div>

        {(profile.skills.length > 0 ||
          profile.keywords.length > 0 ||
          profile.qualifications.length > 0) && (
          <div className="grid gap-4 sm:grid-cols-3">
            <ChipList label="Skills" values={profile.skills} />
            <ChipList label="Schlagworte" values={profile.keywords} />
            <ChipList label="Qualifikationen" values={profile.qualifications} />
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <DocumentPreview
            title="Lebenslauf"
            fileName={cvFileName}
            mimeType={cvMimeType}
            href={`/api/portal-pruefungen/${id}/cv`}
          />
          <DocumentPreview
            title="Qualifikationen"
            fileName={certificateFileName}
            mimeType={certificateMimeType}
            href={`/api/portal-pruefungen/${id}/qualifikationen`}
          />
        </div>
      </div>
    </section>
  );
}

function Meta({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="border border-[#E8E4DC] bg-[#F7F4EE] p-3">
      <dt className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#0A111B]/50">{label}</dt>
      <dd className="mt-1 text-[15px] font-semibold tracking-tight text-[#0A111B]">
        {value?.trim() ? value : "—"}
      </dd>
    </div>
  );
}

function ChipList({ label, values }: { label: string; values: string[] }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">{label}</p>
      {values.length === 0 ? (
        <p className="mt-2 text-sm text-[#0A111B]/45">—</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((value) => (
            <span
              key={value}
              className="border border-[#E8E4DC] bg-[#F7F4EE] px-2.5 py-0.5 text-xs text-[#0A111B]"
            >
              {value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
