import { DeskHero } from "@/components/ui/desk-hero";
import { getCompanies } from "@/lib/queries/companies";
import { CompanyTable } from "@/components/kunden/company-table";

export default async function AnfragenPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const companies = await getCompanies("alle", {
    search: searchParams.q,
    scope: "anfragen",
  });

  return (
    <div className="flex flex-col gap-5">
      <DeskHero
        kicker="Mandanten"
        title="Anfragen"
        description="Neue Mandanten ohne bestehendes Geschäft — Marktplatz und offene Anfragen. Erst nach Status „Aktiv“ erscheinen sie unter Kunden."
      />

      <section className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">Anfragen</p>
          <p className="text-[11px] text-[#C85A32]">{companies.length} sichtbar</p>
        </div>
        <CompanyTable
          companies={companies}
          emptyTitle="Keine offenen Anfragen"
          emptyDescription="Neue Marktplatz-Anfragen und Neukunden erscheinen hier."
        />
      </section>
    </div>
  );
}
