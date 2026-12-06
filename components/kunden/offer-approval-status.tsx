"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { CompanyListItem } from "@/lib/queries/companies";

export function OfferApprovalStatus({
  companyId,
  approval,
}: {
  companyId: string;
  approval: CompanyListItem["offer_approval"];
}) {
  const [open, setOpen] = useState(false);
  if (!approval || approval.kind === "none") {
    return <span className="text-[#0A111B]/45">–</span>;
  }

  const href = approval.vacancyId
    ? `/kunden/${companyId}?anfrage=${approval.vacancyId}`
    : `/kunden/${companyId}`;

  if (approval.kind !== "rejected") {
    return (
      <Link href={href} className="inline-flex">
        <Badge variant={approval.variant}>{approval.label}</Badge>
      </Link>
    );
  }

  return (
    <div className="max-w-[16rem]">
      <button
        type="button"
        className="inline-flex text-left"
        onClick={() => setOpen((value) => !value)}
      >
        <Badge variant="red">{approval.label}</Badge>
      </button>
      {open ? (
        <div className="mt-2 whitespace-pre-wrap text-xs leading-5 text-red-700">
          {approval.rejectedSeat ? `${approval.rejectedSeat}: ` : ""}
          {approval.reason || "Keine Begründung hinterlegt."}
          <Link href={href} className="mt-1 block text-[#C85A32] hover:underline">
            Zur Anfrage
          </Link>
        </div>
      ) : (
        <p className="mt-1 text-[11px] text-[#0A111B]/50">Ablehnungsgrund anzeigen</p>
      )}
    </div>
  );
}
