import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { employmentTypeLabels } from "@/lib/labels";
import { formatCurrency, formatDate } from "@/lib/utils";

const sourceLabels: Record<string, string> = {
  portal: "Portal",
  email: "E-Mail",
  telefon: "Telefon",
  sonstige: "Sonstige",
};

const closeReasonLabels: Record<string, string> = {
  kunde_storniert: "Kunde storniert",
  position_intern_besetzt: "Position intern besetzt",
  budget_gestrichen: "Budget gestrichen",
  kein_geeigneter_kandidat: "Kein geeigneter Kandidat",
  sonstiges: "Sonstiges",
};

export function VacancyTable({ tab, vacancies }: { tab: string; vacancies: any[] }) {
  if (vacancies.length === 0) {
    return (
      <div className="px-5 py-16 text-center">
        <p className="text-sm font-medium text-[#0A111B]">Keine Vakanzen in dieser Ansicht</p>
        <p className="mt-1 text-sm text-[#0A111B]/55">Neue Einträge erscheinen hier automatisch.</p>
      </div>
    );
  }

  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[900px] text-sm">
        <thead>
          <tr className="border-b border-[#E8E4DC] bg-[#F7F4EE] text-left text-[11px] font-medium uppercase tracking-[0.12em] text-[#0A111B]/50">
            <th className="px-5 py-3">Vakanz</th>
            <th className="px-5 py-3">Kunde</th>
            {tab === "neue_anfrage" && <th className="px-5 py-3">Quelle</th>}
            {tab === "in_bearbeitung" && <th className="px-5 py-3">Einreichungen</th>}
            {tab === "besetzt" && (
              <>
                <th className="px-5 py-3">Besetzt mit</th>
                <th className="px-5 py-3">Startdatum</th>
                <th className="px-5 py-3">Honorar</th>
              </>
            )}
            {tab === "geschlossen" && <th className="px-5 py-3">Grund</th>}
            <th className="px-5 py-3">Recruiter</th>
            <th className="px-5 py-3">Aktualisiert</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E8E4DC]">
          {vacancies.map((v) => (
            <tr key={v.id} className="group hover:bg-[#F7F4EE]">
              <td className="px-5 py-3">
                <Link href={`/vakanzen/${v.id}`} className="font-medium text-[#0A111B] group-hover:text-[#C85A32]">
                  {v.title}
                </Link>
                <p className="text-xs text-[#0A111B]/55">{employmentTypeLabels[v.employment_type]}</p>
              </td>
              <td className="px-5 py-3 text-[#0A111B]">{v.company?.name ?? "–"}</td>
              {tab === "neue_anfrage" && (
                <td className="px-5 py-3">
                  <Badge variant="neutral">{sourceLabels[v.source] ?? v.source}</Badge>
                </td>
              )}
              {tab === "in_bearbeitung" && (
                <td className="px-5 py-3 font-medium text-[#0A111B]">{v.submissions?.length ?? 0}</td>
              )}
              {tab === "besetzt" && (
                <>
                  <td className="px-5 py-3 text-[#0A111B]">
                    {v.filled_candidate
                      ? `${v.filled_candidate.first_name} ${v.filled_candidate.last_name}`
                      : "–"}
                  </td>
                  <td className="px-5 py-3 text-[#0A111B]/65">{formatDate(v.filled_start_date)}</td>
                  <td className="px-5 py-3 text-[#0A111B]">{formatCurrency(v.filled_fee, v.currency)}</td>
                </>
              )}
              {tab === "geschlossen" && (
                <td className="px-5 py-3 text-[#0A111B]/65">
                  {closeReasonLabels[v.close_reason] ?? "–"}
                </td>
              )}
              <td className="px-5 py-3 text-[#0A111B]/65">{v.assigned_recruiter?.full_name ?? "–"}</td>
              <td className="px-5 py-3 text-[#0A111B]/65">{formatDate(v.updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
