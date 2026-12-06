import { DeskHero } from "@/components/ui/desk-hero";
import { getCompanies, getCompanyTabCounts, parseCompanyTab } from "@/lib/queries/companies";
import { CompanyTabsNav } from "@/components/kunden/company-tabs-nav";
import { CompanyTable } from "@/components/kunden/company-table";

export default async function KundenPage({
  searchParams,
}: {
  searchParams: { tab?: string; q?: string };
}) {
  const tab = parseCompanyTab(searchParams.tab);
  const [counts, companies] = await Promise.all([
    getCompanyTabCounts("kunden"),
    getCompanies(tab, { search: searchParams.q, scope: "kunden" }),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <DeskHero
        kicker="Mandanten"
        title="Kunden"
        description="Bestehende Geschäftsbeziehungen. Neue Mandanten ohne Auftrag stehen unter Anfragen."
      />

      <CompanyTabsNav activeTab={tab} counts={counts} />

      <section className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">Kundenliste</p>
          <p className="text-[11px] text-[#C85A32]">{companies.length} sichtbar</p>
        </div>
        <CompanyTable companies={companies} />
      </section>
    </div>
  );
}
