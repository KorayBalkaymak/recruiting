import { eq, inArray } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { getDb } from "@/lib/db";
import { companies, vacancies } from "@/lib/db/schema";
import { isDemoMode } from "@/lib/demo/mode";
import { getVacancyTabCounts } from "@/lib/queries/vacancies";
import { PipelineFunnelChart } from "@/components/reporting/pipeline-funnel-chart";
import { TopCustomersChart } from "@/components/reporting/top-customers-chart";
import { DeskHero } from "@/components/ui/desk-hero";
import { cn } from "@/lib/utils";

const stageLabels: Record<string, string> = {
  neue_anfrage: "Neue Anfragen",
  offen: "Offen",
  in_bearbeitung: "In Bearbeitung",
  besetzt: "Besetzt",
  geschlossen: "Geschlossen",
};

async function getReportingData() {
  if (isDemoMode()) {
    const supabase = createClient();
    const [tabCounts, { data: openVacancies }] = await Promise.all([
      getVacancyTabCounts(),
      supabase
        .from("vacancies")
        .select("company_id, status, company:companies(name)")
        .in("status", ["neue_anfrage", "offen", "in_bearbeitung"]),
    ]);
    return { tabCounts, vacancies: openVacancies ?? [] };
  }

  const db = getDb();
  const [tabCounts, vacancyRows] = await Promise.all([
    getVacancyTabCounts(),
    db
      .select({
        companyId: vacancies.companyId,
        status: vacancies.status,
        companyName: companies.name,
      })
      .from(vacancies)
      .leftJoin(companies, eq(companies.id, vacancies.companyId))
      .where(inArray(vacancies.status, ["neue_anfrage", "offen", "in_bearbeitung"])),
  ]);

  return {
    tabCounts,
    vacancies: vacancyRows.map((v) => ({
      company_id: v.companyId,
      status: v.status,
      company: { name: v.companyName },
    })),
  };
}

export default async function ReportingPage() {
  const { tabCounts, vacancies: openVacancies } = await getReportingData();

  const funnelData = Object.entries(tabCounts).map(([stage, count]) => ({
    stage: stageLabels[stage] ?? stage,
    count,
  }));

  const customerCounts = new Map<string, number>();
  openVacancies.forEach((v: { company?: { name?: string | null } | null }) => {
    const name = v.company?.name ?? "Unbekannt";
    customerCounts.set(name, (customerCounts.get(name) ?? 0) + 1);
  });
  const topCustomers = Array.from(customerCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return (
    <div className="flex flex-col gap-5">
      <DeskHero
        kicker="Steuerung"
        title="Reporting"
        description="Kennzahlen zur Recruiting-Pipeline — Anfragen, Bearbeitung und Besetzung."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard label="Neue Anfragen" value={String(tabCounts.neue_anfrage ?? 0)} featured />
        <KpiCard label="Vakanzen in Bearbeitung" value={String(tabCounts.in_bearbeitung)} />
        <KpiCard label="Besetzte Vakanzen" value={String(tabCounts.besetzt ?? 0)} />
      </div>

      <section className="overflow-hidden border border-[#E8E4DC] bg-white p-5">
        <p className="mb-4 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
          Vakanzen-Pipeline
        </p>
        <PipelineFunnelChart data={funnelData} />
      </section>

      <section className="overflow-hidden border border-[#E8E4DC] bg-white p-5">
        <p className="mb-4 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
          Top-Kunden nach offenen Vakanzen
        </p>
        {topCustomers.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#0A111B]/55">Keine offenen Vakanzen vorhanden.</p>
        ) : (
          <TopCustomersChart data={topCustomers} />
        )}
      </section>
    </div>
  );
}

function KpiCard({
  label,
  value,
  featured = false,
}: {
  label: string;
  value: string;
  featured?: boolean;
}) {
  return (
    <div
      className={cn(
        "p-5",
        featured
          ? "bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-white"
          : "border border-[#E8E4DC] bg-[#F7F4EE] text-[#0A111B]"
      )}
    >
      <p
        className={cn(
          "text-[11px] font-medium uppercase tracking-[0.16em]",
          featured ? "text-[#E4572E]" : "text-[#0A111B]/50"
        )}
      >
        {label}
      </p>
      <p className="mt-2 font-heading text-[2rem] font-normal tracking-tight">{value}</p>
    </div>
  );
}
