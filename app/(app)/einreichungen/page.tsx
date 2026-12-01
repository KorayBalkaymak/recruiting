import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { getDb } from "@/lib/db";
import { candidates, companies, vacancies, vacancySubmissions } from "@/lib/db/schema";
import { num, toIsoRequired } from "@/lib/db/crm";
import { isDemoMode } from "@/lib/demo/mode";
import { Badge } from "@/components/ui/badge";
import { DeskHero } from "@/components/ui/desk-hero";
import { DeskTabs } from "@/components/ui/desk-tabs";
import { submissionStatusLabels } from "@/lib/labels";
import { formatCurrency, formatDate, initials } from "@/lib/utils";

const statusFilters = [
  { value: "alle", label: "Alle" },
  { value: "vorgeschlagen", label: "Vorgeschlagen" },
  { value: "angefragt", label: "Angefragt" },
  { value: "in_pruefung", label: "In Prüfung" },
  { value: "vorstellungsgespraech", label: "Vorstellungsgespräch" },
  { value: "besetzt", label: "Besetzt" },
  { value: "abgelehnt", label: "Abgelehnt" },
] as const;

type SubmissionRow = {
  id: string;
  match_score: number | null;
  status: string;
  submitted_at: string | null;
  created_at: string;
  candidate: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    anonymized_title: string | null;
    hourly_rate_net: number | null;
  };
  vacancy: {
    id: string;
    title: string | null;
    company: { id: string; name: string | null } | null;
  };
};

async function getSubmissions(status: string): Promise<SubmissionRow[]> {
  if (isDemoMode()) {
    const supabase = createClient();
    let query = supabase
      .from("vacancy_submissions")
      .select(
        `id, match_score, status, submitted_at, created_at,
       candidate:candidates(id, first_name, last_name, anonymized_title, hourly_rate_net),
       vacancy:vacancies(id, title, company:companies(id, name))`
      )
      .order("created_at", { ascending: false });
    if (status !== "alle") {
      query = query.eq("status", status);
    }
    const { data } = await query;
    return (data ?? []) as SubmissionRow[];
  }

  const db = getDb();
  const rows = await db
    .select({
      id: vacancySubmissions.id,
      matchScore: vacancySubmissions.matchScore,
      status: vacancySubmissions.status,
      submittedAt: vacancySubmissions.submittedAt,
      createdAt: vacancySubmissions.createdAt,
      candidateId: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      anonymizedTitle: candidates.anonymizedTitle,
      hourlyRateNet: candidates.hourlyRateNet,
      vacancyId: vacancies.id,
      vacancyTitle: vacancies.title,
      companyId: companies.id,
      companyName: companies.name,
    })
    .from(vacancySubmissions)
    .innerJoin(candidates, eq(candidates.id, vacancySubmissions.candidateId))
    .innerJoin(vacancies, eq(vacancies.id, vacancySubmissions.vacancyId))
    .leftJoin(companies, eq(companies.id, vacancies.companyId))
    .orderBy(desc(vacancySubmissions.createdAt));

  const mapped = rows.map((r) => ({
    id: r.id,
    match_score: num(r.matchScore),
    status: r.status,
    submitted_at: r.submittedAt ? toIsoRequired(r.submittedAt) : null,
    created_at: toIsoRequired(r.createdAt),
    candidate: {
      id: r.candidateId,
      first_name: r.firstName,
      last_name: r.lastName,
      anonymized_title: r.anonymizedTitle,
      hourly_rate_net: num(r.hourlyRateNet),
    },
    vacancy: {
      id: r.vacancyId,
      title: r.vacancyTitle,
      company: r.companyId ? { id: r.companyId, name: r.companyName } : null,
    },
  }));

  if (status === "alle") return mapped;
  return mapped.filter((s) => s.status === status);
}

export default async function EinreichungenPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const status = searchParams.status ?? "alle";
  const submissions = await getSubmissions(status);

  return (
    <div className="flex flex-col gap-5">
      <DeskHero
        kicker="Matching"
        title="Einreichungen"
        description="Kandidaten-Einreichungen über alle Vakanzen hinweg — Status und Match auf einen Blick."
      />

      <DeskTabs
        items={statusFilters.map((f) => ({
          href: f.value === "alle" ? "/einreichungen" : `/einreichungen?status=${f.value}`,
          label: f.label,
          active: status === f.value,
        }))}
      />

      <section className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">Liste</p>
          <p className="text-[11px] text-[#E4572E]">{submissions.length} sichtbar</p>
        </div>
        {submissions.length === 0 ? (
          <p className="px-5 py-16 text-center text-sm text-[#0A111B]/55">
            Keine Einreichungen in dieser Ansicht.
          </p>
        ) : (
          <ul className="divide-y divide-[#E8E4DC]">
            {submissions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-[#F7F4EE]">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-xs font-semibold text-white">
                    {initials(s.candidate?.first_name, s.candidate?.last_name)}
                  </span>
                  <div>
                    <Link
                      href={`/kandidaten/${s.candidate?.id}`}
                      className="font-medium text-[#0A111B] hover:text-[#E4572E]"
                    >
                      {s.candidate?.first_name} {s.candidate?.last_name}
                    </Link>
                    <p className="text-xs text-[#0A111B]/55">
                      →{" "}
                      <Link href={`/vakanzen/${s.vacancy?.id}`} className="hover:text-[#E4572E]">
                        {s.vacancy?.title}
                      </Link>{" "}
                      · {s.vacancy?.company?.name}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {s.candidate?.hourly_rate_net ? (
                    <span className="text-xs text-[#0A111B]/55">
                      {formatCurrency(s.candidate.hourly_rate_net)}/Std.
                    </span>
                  ) : null}
                  {s.match_score != null ? <Badge variant="brand">{s.match_score}% Match</Badge> : null}
                  <Badge variant="neutral">{submissionStatusLabels[s.status] ?? s.status}</Badge>
                  <span className="w-16 shrink-0 text-right text-xs text-[#0A111B]/50">
                    {formatDate(s.created_at)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
