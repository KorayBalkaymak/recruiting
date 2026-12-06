import Link from "next/link";
import { Building2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { companyStatusLabels } from "@/lib/labels";
import { formatDate } from "@/lib/utils";
import type { CompanyListItem } from "@/lib/queries/companies";
import { OfferApprovalStatus } from "@/components/kunden/offer-approval-status";

export function CompanyTable({
  companies,
  emptyTitle = "Keine Kunden in dieser Ansicht",
  emptyDescription = "Passe den Tab oder Filter an.",
}: {
  companies: CompanyListItem[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (companies.length === 0) {
    return (
      <div className="px-5 py-16 text-center">
        <p className="text-sm font-medium text-[#0A111B]">{emptyTitle}</p>
        <p className="mt-1 text-sm text-[#0A111B]/55">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[1040px] text-sm">
        <thead>
          <tr className="border-b border-[#E8E4DC] bg-[#F7F4EE] text-left text-[11px] font-medium uppercase tracking-[0.12em] text-[#0A111B]/50">
            <th className="px-5 py-3">Unternehmen</th>
            <th className="px-5 py-3">Status</th>
            <th className="px-5 py-3">Freigabe</th>
            <th className="px-5 py-3">Offene Vakanzen</th>
            <th className="px-5 py-3">Interessenten</th>
            <th className="px-5 py-3">KAM</th>
            <th className="px-5 py-3">Letzter Kontakt</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E8E4DC]">
          {companies.map((company) => {
            const statusInfo = companyStatusLabels[company.status];
            return (
              <tr key={company.id} className="group hover:bg-[#F7F4EE]">
                <td className="px-5 py-3">
                  <Link href={`/kunden/${company.id}`} className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-white">
                      <Building2 className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span>
                      <span className="block font-medium text-[#0A111B] group-hover:text-[#C85A32]">
                        {company.name}
                      </span>
                      <span className="block text-xs text-[#0A111B]/55">
                        {company.industry ?? "–"} · {company.city ?? "–"}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="px-5 py-3">
                  <Link href={`/kunden/${company.id}`} className="block">
                    <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                    {typeof company.months_without_vacancy === "number" && (
                      <span className="ml-2 text-xs text-[#0A111B]/50">
                        seit {company.months_without_vacancy} Mon.
                      </span>
                    )}
                  </Link>
                </td>
                <td className="px-5 py-3">
                  <OfferApprovalStatus companyId={company.id} approval={company.offer_approval} />
                </td>
                <td className="px-5 py-3">
                  <Link href={`/kunden/${company.id}`} className="block font-medium text-[#0A111B]">
                    {company.open_vacancies_count}
                  </Link>
                </td>
                <td className="px-5 py-3">
                  {company.interests.length === 0 ? (
                    <Link href={`/kunden/${company.id}`} className="block text-[#0A111B]/45">
                      –
                    </Link>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {company.interests.map((interest) => (
                        <li key={`${interest.candidate_id}-${interest.vacancy_title}`}>
                          <Link
                            href={`/kandidaten/${interest.candidate_id}`}
                            className="block hover:text-[#C85A32]"
                          >
                            <span className="font-medium text-[#0A111B]">
                              {interest.first_name} {interest.last_name}
                            </span>
                            <span className="mt-0.5 block text-xs text-[#0A111B]/55">
                              {interest.vacancy_title}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-5 py-3">
                  <Link href={`/kunden/${company.id}`} className="block text-[#0A111B]/65">
                    {company.assigned_kam?.full_name ?? "–"}
                  </Link>
                </td>
                <td className="px-5 py-3">
                  <Link href={`/kunden/${company.id}`} className="block text-[#0A111B]/65">
                    {formatDate(company.last_contact_at)}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
