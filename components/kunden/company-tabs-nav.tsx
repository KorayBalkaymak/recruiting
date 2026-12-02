import { DeskTabs } from "@/components/ui/desk-tabs";

const tabs = [
  { value: "alle", label: "Alle Kunden" },
  { value: "offen", label: "Offen" },
  { value: "in_bearbeitung", label: "In Bearbeitung" },
  { value: "geschlossen", label: "Geschlossen" },
] as const;

export function CompanyTabsNav({
  activeTab,
  counts,
}: {
  activeTab: string;
  counts: Record<string, number>;
}) {
  return (
    <DeskTabs
      items={tabs.map((tab) => ({
        href: tab.value === "alle" ? "/kunden" : `/kunden?tab=${tab.value}`,
        label: tab.label,
        active: tab.value === activeTab,
        count: counts[tab.value] ?? 0,
      }))}
    />
  );
}
