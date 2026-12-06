import Link from "next/link";
import { cn } from "@/lib/utils";

export type DeskTabItem = {
  href: string;
  label: string;
  active: boolean;
  count?: number;
};

export function DeskTabs({ items }: { items: DeskTabItem[] }) {
  return (
    <nav className="flex flex-wrap gap-px bg-[#E8E4DC]">
      {items.map((tab) => (
        <Link
          key={tab.href + tab.label}
          href={tab.href}
          className={cn(
            "flex min-w-[6.5rem] flex-1 items-center justify-between gap-2 px-3 py-2.5",
            tab.active ? "bg-[#C85A32] text-white" : "bg-white text-[#0A111B] hover:bg-[#F7F4EE]"
          )}
        >
          <span className="text-[13px] font-medium">{tab.label}</span>
          {tab.count != null ? (
            <span
              className={cn(
                "px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                tab.active ? "bg-white/20 text-white" : "bg-[#0a131c] text-white"
              )}
            >
              {tab.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
