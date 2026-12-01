import { DeskTabs } from "@/components/ui/desk-tabs";

const tabs = [
  { value: "neue_anfrage", label: "Neue Anfragen" },
  { value: "offen", label: "Offen" },
  { value: "in_bearbeitung", label: "In Bearbeitung" },
  { value: "besetzt", label: "Besetzt" },
  { value: "geschlossen", label: "Geschlossen" },
] as const;

export function VacancyTabsNav({
  activeTab,
  counts,
}: {
  activeTab: string;
  counts: Record<string, number>;
}) {
  return (
    <DeskTabs
      items={tabs.map((tab) => ({
        href: `/vakanzen?tab=${tab.value}`,
        label: tab.label,
        active: tab.value === activeTab,
        count: counts[tab.value] ?? 0,
      }))}
    />
  );
}
