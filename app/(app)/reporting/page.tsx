import { eq, inArray } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { getDb } from "@/lib/db";
import { companies, vacancies } from "@/lib/db/schema";
import { isDemoMode } from "@/lib/demo/mode";
import { getVacancyTabCounts } from "@/lib/queries/vacancies";
import { PipelineFunnelChart } from "@/components/reporting/pipeline-funnel-chart";
import { TopCustomersChart } from "@/components/reporting/top-customers-chart";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";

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
      <PageHeader
        title="Reporting"
        description="Kennzahlen zur Recruiting-Pipeline."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Neue Anfragen" value={String(tabCounts.neue_anfrage ?? 0)} />
        <KpiCard label="Vakanzen in Bearbeitung" value={String(tabCounts.in_bearbeitung)} />
        <KpiCard label="Besetzte Vakanzen" value={String(tabCounts.besetzt ?? 0)} />
      </div>

      <Panel className="p-5">
        <h2 className="mb-3 text-sm font-medium tracking-tight text-ink">Vakanzen-Pipeline</h2>
        <PipelineFunnelChart data={funnelData} />
      </Panel>

      <Panel className="p-5">
        <h2 className="mb-3 text-sm font-medium tracking-tight text-ink">Top-Kunden nach offenen Vakanzen</h2>
        {topCustomers.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-muted">Keine offenen Vakanzen vorhanden.</p>
        ) : (
          <TopCustomersChart data={topCustomers} />
        )}
      </Panel>
    </div>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <Panel className="p-5">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight text-ink">{value}</p>
    </Panel>
  );
}
