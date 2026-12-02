import { redirect } from "next/navigation";

export default function VakanzenPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const tab = searchParams.tab;
  if (tab === "offen") redirect("/kunden?tab=offen");
  if (tab === "in_bearbeitung") redirect("/kunden?tab=in_bearbeitung");
  if (tab === "geschlossen" || tab === "besetzt") redirect("/kunden?tab=geschlossen");
  redirect("/kunden");
}
