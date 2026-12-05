import Link from "next/link";
import { cn } from "@/lib/utils";

type TabDef = { value: string; label: string };

export function CandidateTabsNav({
  tabs,
  counts,
  activeTab,
}: {
  tabs: readonly TabDef[];
  counts: Record<string, number>;
  activeTab: string;
}) {
  return (
    <nav className="flex flex-wrap gap-px overflow-x-auto bg-[#E8E4DC]">
      {tabs.map((tab) => {
        const isActive = tab.value === activeTab;
        return (
          <Link
            key={tab.value}
            href={tab.value === "alle" ? "/kandidaten" : `/kandidaten?tab=${tab.value}`}
            className={cn(
              "flex min-w-[6.5rem] flex-1 items-center justify-between gap-2 px-3 py-2.5",
              isActive ? "bg-[#E4572E] text-white" : "bg-white text-[#0A111B] hover:bg-[#F7F4EE]"
            )}
          >
            <span className="text-[13px] font-medium">{tab.label}</span>
            <span
              className={cn(
                "px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                isActive ? "bg-white/20 text-white" : "bg-[#0a131c] text-white"
              )}
            >
              {counts[tab.value] ?? 0}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
