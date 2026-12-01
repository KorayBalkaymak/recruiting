import Link from "next/link";
import { cn } from "@/lib/utils";
import { DeskTabs } from "@/components/ui/desk-tabs";

const tabs = [
  { value: "alle", label: "Alle Kunden" },
  { value: "neukunde", label: "Neukunden" },
  { value: "aktiv", label: "Aktiv" },
  { value: "ohne_aktive_vakanz", label: "Ohne aktive Vakanz" },
  { value: "inaktiv", label: "Inaktiv" },
] as const;

const periodOptions = [
  { value: "3", label: "> 3 Monate" },
  { value: "6", label: "> 6 Monate" },
  { value: "12", label: "> 12 Monate" },
];

export function CompanyTabsNav({
  activeTab,
  counts,
  activePeriod,
}: {
  activeTab: string;
  counts: Record<string, number>;
  activePeriod?: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <DeskTabs
        items={tabs.map((tab) => ({
          href: tab.value === "alle" ? "/kunden" : `/kunden?tab=${tab.value}`,
          label: tab.label,
          active: tab.value === activeTab,
          count: counts[tab.value] ?? 0,
        }))}
      />

      {activeTab === "ohne_aktive_vakanz" ? (
        <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs">
          <span className="text-[#0A111B]/55">Zeitraum ohne Vakanz:</span>
          {periodOptions.map((p) => (
            <Link
              key={p.value}
              href={`/kunden?tab=ohne_aktive_vakanz&period=${p.value}`}
              className={cn(
                "border px-2.5 py-1 transition-colors",
                activePeriod === p.value
                  ? "border-[#E4572E] bg-[#E4572E] text-white"
                  : "border-[#E8E4DC] bg-white text-[#0A111B]/70 hover:border-[#E4572E]"
              )}
            >
              {p.label}
            </Link>
          ))}
          {activePeriod ? (
            <Link href="/kunden?tab=ohne_aktive_vakanz" className="text-[#0A111B]/55 underline">
              Zurücksetzen
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
