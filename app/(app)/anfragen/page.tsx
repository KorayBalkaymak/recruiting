import Link from "next/link";
import { Inbox, Mail, Phone, Globe } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { getDb } from "@/lib/db";
import { companies, profiles, vacancies } from "@/lib/db/schema";
import { toIsoRequired } from "@/lib/db/crm";
import { isDemoMode } from "@/lib/demo/mode";
import { employmentTypeLabels } from "@/lib/labels";
import { formatDate } from "@/lib/utils";
import { DeskHero } from "@/components/ui/desk-hero";

const sourceIcons: Record<string, typeof Mail> = {
  portal: Globe,
  email: Mail,
  telefon: Phone,
  sonstige: Inbox,
};

const sourceLabels: Record<string, string> = {
  portal: "Portal",
  email: "E-Mail",
  telefon: "Telefon",
  sonstige: "Sonstige",
};

type RequestRow = {
  id: string;
  title: string;
  source: string;
  employment_type: string;
  location: string | null;
  requirements: string | null;
  created_at: string;
  company: { id: string; name: string | null } | null;
  assigned_recruiter: { id: string; full_name: string | null } | null;
};

async function getRequests(): Promise<RequestRow[]> {
  if (isDemoMode()) {
    const supabase = createClient();
    const { data } = await supabase
      .from("vacancies")
      .select(
        "id, title, source, employment_type, location, requirements, created_at, company:companies(id, name), assigned_recruiter:profiles(id, full_name)"
      )
      .eq("status", "neue_anfrage")
      .order("created_at", { ascending: false });
    return (data ?? []) as RequestRow[];
  }

  const rows = await getDb()
    .select({
      vacancy: vacancies,
      requirements: vacancies.requirements,
      companyId: companies.id,
      companyName: companies.name,
      recruiterId: profiles.id,
      recruiterName: profiles.fullName,
    })
    .from(vacancies)
    .leftJoin(companies, eq(companies.id, vacancies.companyId))
    .leftJoin(profiles, eq(profiles.id, vacancies.assignedRecruiterId))
    .where(eq(vacancies.status, "neue_anfrage"))
    .orderBy(desc(vacancies.createdAt));

  return rows.map((r) => ({
    id: r.vacancy.id,
    title: r.vacancy.title,
    source: r.vacancy.source,
    employment_type: r.vacancy.employmentType,
    location: r.vacancy.location,
    requirements: r.vacancy.requirements,
    created_at: toIsoRequired(r.vacancy.createdAt),
    company: r.companyId ? { id: r.companyId, name: r.companyName } : null,
    assigned_recruiter: r.recruiterId ? { id: r.recruiterId, full_name: r.recruiterName } : null,
  }));
}

export default async function AnfragenPage() {
  const requests = await getRequests();

  return (
    <div className="flex flex-col gap-5">
      <DeskHero
        kicker="Posteingang"
        title="Anfragen"
        description="Neu eingegangene Vakanz-Anfragen über Portal, E-Mail und Telefon — bereit zur Zuweisung."
      />

      <section className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">Offene Anfragen</p>
          <p className="text-[11px] text-[#E4572E]">{requests.length} sichtbar</p>
        </div>
        {requests.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Inbox className="mx-auto mb-2 h-8 w-8 text-[#E4572E]" strokeWidth={1.5} />
            <p className="text-sm font-medium text-[#0A111B]">Posteingang leer</p>
            <p className="mt-1 text-sm text-[#0A111B]/55">Neue Anfragen erscheinen hier automatisch.</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E8E4DC]">
            {requests.map((r) => {
              const Icon = sourceIcons[r.source] ?? Inbox;
              const profileHref = r.company?.id
                ? `/kunden/${r.company.id}?anfrage=${r.id}`
                : `/vakanzen/${r.id}`;
              return (
                <li key={r.id}>
                  <Link
                    href={profileHref}
                    className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[#F7F4EE]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-white">
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-[#0A111B]">{r.company?.name ?? r.title}</p>
                        <p className="text-xs text-[#0A111B]/55">
                          {r.title} · {sourceLabels[r.source]} ·{" "}
                          {employmentTypeLabels[r.employment_type]} · {r.location ?? "Ort offen"}
                        </p>
                        {typeof r.requirements === "string" &&
                        r.requirements.includes("ohne passendes Profil") ? (
                          <p className="mt-1 text-xs font-medium text-[#E4572E]">Offene Suche vom Marktplatz</p>
                        ) : typeof r.requirements === "string" &&
                          r.requirements.includes("Marktplatz-Anfrage") ? (
                          <p className="mt-1 text-xs font-medium text-[#E4572E]">Talentinteresse vom Marktplatz</p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[#0A111B]/50">{formatDate(r.created_at)}</span>
                      <span className="bg-[#E4572E] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
                        Kundenprofil öffnen
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
