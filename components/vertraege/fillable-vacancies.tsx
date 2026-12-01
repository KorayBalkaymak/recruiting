"use client";

import { useTransition } from "react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { createContractFromVacancy } from "@/app/(app)/vertraege/actions";

export function FillableVacancies({ vacancies }: { vacancies: any[] }) {
  const [isPending, startTransition] = useTransition();

  if (vacancies.length === 0) return null;

  return (
    <div className="overflow-hidden border border-[#E8E4DC] bg-white">
      <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-5 py-2.5">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">
          Besetzte Vakanzen ohne Vertrag
        </p>
        <p className="text-[11px] text-[#E4572E]">{vacancies.length} offen</p>
      </div>
      <ul className="divide-y divide-[#E8E4DC]">
        {vacancies.map((v) => (
          <li key={v.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
            <div>
              <p className="font-medium text-[#0A111B]">{v.title}</p>
              <p className="text-xs text-[#0A111B]/55">
                {v.company?.name} ·{" "}
                {v.filled_candidate ? `${v.filled_candidate.first_name} ${v.filled_candidate.last_name}` : "–"} · Start{" "}
                {formatDate(v.filled_start_date)} · {formatCurrency(v.filled_fee, v.currency)}
              </p>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={() => startTransition(() => createContractFromVacancy(v.id))}
              className="inline-flex min-h-9 items-center bg-[#E4572E] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26] disabled:opacity-50"
            >
              Vertrag anlegen
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
