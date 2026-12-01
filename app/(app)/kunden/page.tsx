import Link from "next/link";
import { Plus } from "lucide-react";
import { DeskHero } from "@/components/ui/desk-hero";
import { getCompanies, getCompanyTabCounts, type CompanyTab } from "@/lib/queries/companies";
import { CompanyTabsNav } from "@/components/kunden/company-tabs-nav";
import { CompanyTable } from "@/components/kunden/company-table";

export default async function KundenPage({
  searchParams,
}: {
  searchParams: { tab?: string; period?: string; q?: string };
}) {
  const tab = (searchParams.tab ?? "alle") as CompanyTab;
  const [counts, companies] = await Promise.all([
    getCompanyTabCounts(),
    getCompanies(tab, {
      minMonthsWithoutVacancy: searchParams.period ? Number(searchParams.period) : undefined,
      search: searchParams.q,
    }),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <DeskHero
        kicker="Mandanten"
        title="Kunden"
        description="Status, Ansprechpartner und Historie im Blick — vom Neukunden bis zur Inaktivität."
      >
        <Link
          href="/kunden/neu"
          className="inline-flex min-h-11 items-center gap-2 bg-[#E4572E] px-4 text-[12px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26]"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          Neuer Kunde
        </Link>
      </DeskHero>

      <CompanyTabsNav activeTab={tab} counts={counts} activePeriod={searchParams.period} />

      <section className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">Kundenliste</p>
          <p className="text-[11px] text-[#E4572E]">{companies.length} sichtbar</p>
        </div>
        <CompanyTable companies={companies} />
      </section>
    </div>
  );
}
