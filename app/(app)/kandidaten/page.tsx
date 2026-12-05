import Link from "next/link";
import { FileWarning, Plus, Search } from "lucide-react";
import { candidateTabs } from "@/lib/labels";
import { MISSING_DOCUMENTS_TAB } from "@/lib/candidate/recruiter-workflow";
import { getCandidateTabCounts, getCandidates } from "@/lib/queries/candidates";
import { CandidateTable } from "@/components/kandidaten/candidate-table";
import { CandidateTabsNav } from "@/components/kandidaten/candidate-tabs-nav";
import { LiveRefresh } from "@/components/kandidaten/live-refresh";
import { cn } from "@/lib/utils";

export default async function KandidatenPage({
  searchParams,
}: {
  searchParams: { tab?: string; q?: string };
}) {
  const tab = searchParams.tab ?? "alle";
  const query = searchParams.q ?? "";
  const [counts, candidates] = await Promise.all([
    getCandidateTabCounts(),
    getCandidates(tab, query),
  ]);
  const missingActive = tab === MISSING_DOCUMENTS_TAB;
  const total = counts.alle ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <LiveRefresh />

      <section className="relative overflow-hidden bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-6 text-white sm:px-8 sm:py-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 top-0 h-40 w-40 bg-[#E4572E]/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[36rem]">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E4572E]">
              Talentpipeline
            </p>
            <h1 className="mt-3 font-heading text-[clamp(1.85rem,3vw,2.55rem)] font-normal leading-[1.05] tracking-[-0.04em]">
              Kandidaten
            </h1>
            <p className="mt-3 max-w-[42ch] text-sm leading-6 text-white/65">
              {total} Profile in der Übersicht. Status, Satz und Verfügbarkeit auf einen Blick.
            </p>
          </div>
          <div className="flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:items-center lg:w-auto">
          <Link
            href="/kandidaten/neu"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 bg-[#E4572E] px-4 text-[12px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26]"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Kandidat hinzufügen
          </Link>
          <form action="/kandidaten" className="relative w-full min-w-0 lg:w-80">
            {tab !== "alle" ? <input type="hidden" name="tab" value={tab} /> : null}
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
            <input
              name="q"
              defaultValue={query}
              placeholder="Name, Titel, E-Mail…"
              className="h-11 w-full border border-white/15 bg-white/10 pl-10 pr-4 text-sm text-white placeholder:text-white/40 outline-none focus:border-[#E4572E]"
            />
          </form>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3">
        <CandidateTabsNav tabs={candidateTabs} counts={counts} activeTab={tab} />
        <Link
          href={missingActive ? "/kandidaten" : `/kandidaten?tab=${MISSING_DOCUMENTS_TAB}`}
          className={cn(
            "flex items-center justify-between gap-4 px-4 py-3.5 transition-colors",
            missingActive
              ? "bg-[#E4572E] text-white"
              : "border border-[#E8E4DC] bg-white hover:border-[#E4572E]"
          )}
        >
          <span className="flex items-center gap-3">
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center",
                missingActive ? "bg-white/15 text-white" : "bg-[#0a131c] text-white"
              )}
            >
              <FileWarning className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <span>
              <span className={cn("block text-sm font-medium", missingActive ? "text-white" : "text-[#0A111B]")}>
                Ohne Unterlagen
              </span>
              <span className={cn("block text-xs", missingActive ? "text-white/75" : "text-[#0A111B]/55")}>
                Registriert, aber Lebenslauf oder Qualifikation fehlt
              </span>
            </span>
          </span>
          <span
            className={cn(
              "text-2xl font-semibold tabular-nums tracking-tight",
              missingActive ? "text-white" : "text-[#0a131c]"
            )}
          >
            {counts[MISSING_DOCUMENTS_TAB] ?? 0}
          </span>
        </Link>
      </div>

      <section className="overflow-hidden border border-[#E8E4DC] bg-white text-[#0A111B]">
        <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">
            {missingActive ? "Fehlende Unterlagen" : candidateTabs.find((item) => item.value === tab)?.label ?? "Liste"}
          </p>
          <p className="text-[11px] text-[#E4572E]">{candidates.length} sichtbar</p>
        </div>
        <CandidateTable candidates={candidates} tab={tab} />
      </section>
    </div>
  );
}
