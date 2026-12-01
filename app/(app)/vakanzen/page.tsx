import Link from "next/link";
import { Plus } from "lucide-react";
import { DeskHero } from "@/components/ui/desk-hero";
import { getVacancies, getVacancyTabCounts } from "@/lib/queries/vacancies";
import { VacancyTabsNav } from "@/components/vakanzen/vacancy-tabs-nav";
import { VacancyTable } from "@/components/vakanzen/vacancy-table";
import type { VacancyStatus } from "@/types/supabase";

export default async function VakanzenPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const tab = (searchParams.tab ?? "offen") as VacancyStatus;
  const [counts, vacancies] = await Promise.all([getVacancyTabCounts(), getVacancies(tab)]);

  return (
    <div className="flex flex-col gap-5">
      <DeskHero
        kicker="Pipeline"
        title="Vakanzen"
        description="Von der Anfrage bis zur Besetzung — jede Rolle in einem klaren Status."
      >
        <Link
          href="/vakanzen/neu"
          className="inline-flex min-h-11 items-center gap-2 bg-[#E4572E] px-4 text-[12px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26]"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          Vakanz anlegen
        </Link>
      </DeskHero>

      <VacancyTabsNav activeTab={tab} counts={counts} />

      <section className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">Vakanzliste</p>
          <p className="text-[11px] text-[#E4572E]">{vacancies.length} sichtbar</p>
        </div>
        <VacancyTable tab={tab} vacancies={vacancies} />
      </section>
    </div>
  );
}
