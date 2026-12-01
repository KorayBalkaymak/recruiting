"use client";

import { useTransition } from "react";
import { Paperclip, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/utils";
import { updateContractStatus } from "@/app/(app)/vertraege/actions";
import { ContractDocuments } from "@/components/vertraege/contract-documents";
import type {
  ContractDocumentListItem,
  ContractListRow,
  ContractVaultDocument,
} from "@/lib/contracts/types";
import type { ContractStatus } from "@/types/supabase";

const statusLabels: Record<ContractStatus, { label: string; variant: "neutral" | "green" | "amber" | "red" }> = {
  entwurf: { label: "Entwurf", variant: "neutral" },
  aktiv: { label: "Aktiv", variant: "green" },
  beendet: { label: "Beendet", variant: "amber" },
  storniert: { label: "Storniert", variant: "red" },
};

export function ContractTable({
  contracts,
  documentsByContract,
  vaultDocuments,
}: {
  contracts: ContractListRow[];
  documentsByContract: Record<string, ContractDocumentListItem[]>;
  vaultDocuments: ContractVaultDocument[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (contracts.length === 0 && vaultDocuments.length === 0) {
    return (
      <p className="px-5 py-16 text-center text-sm text-ink-muted">
        Noch keine Verträge vorhanden. Lade oben rechts ein Dokument hoch oder erstelle einen Vertrag aus
        einer besetzten Vakanz.
      </p>
    );
  }

  function removeVaultDocument(documentId: string) {
    startTransition(async () => {
      const response = await fetch(`/api/vertraege/dokumente/${documentId}`, {
        method: "DELETE",
      });
      if (response.ok) router.refresh();
    });
  }

  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[980px] text-sm">
        <thead>
          <tr className="border-b border-surface-border text-left text-xs text-ink-muted">
            <th className="px-5 py-3 font-medium">Vertrag</th>
            <th className="px-5 py-3 font-medium">Kunde</th>
            <th className="px-5 py-3 font-medium">Kandidat</th>
            <th className="px-5 py-3 font-medium">Start</th>
            <th className="px-5 py-3 font-medium">Honorar</th>
            <th className="px-5 py-3 font-medium">Dokumente</th>
            <th className="px-5 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-border">
          {vaultDocuments.map((doc) => (
            <tr key={`vault-${doc.id}`} className="hover:bg-surface-subtle">
              <td className="px-5 py-3">
                <a
                  href={`/api/vertraege/dokumente/${doc.id}`}
                  className="inline-flex max-w-[280px] items-center gap-2 font-medium text-ink hover:text-[#E4572E]"
                >
                  <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#E4572E]" strokeWidth={1.75} />
                  <span className="truncate">{doc.fileName}</span>
                </a>
              </td>
              <td className="px-5 py-3 text-ink-muted">–</td>
              <td className="px-5 py-3 text-ink-muted">–</td>
              <td className="px-5 py-3 text-ink-muted">{formatDate(doc.createdAt)}</td>
              <td className="px-5 py-3 text-ink-muted">–</td>
              <td className="px-5 py-3">
                <div className="flex items-center gap-2">
                  <a
                    href={`/api/vertraege/dokumente/${doc.id}`}
                    className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E4572E] hover:underline"
                  >
                    Öffnen
                  </a>
                  <button
                    type="button"
                    className="text-ink-muted hover:text-[#E4572E] disabled:opacity-50"
                    aria-label={`${doc.fileName} entfernen`}
                    disabled={isPending}
                    onClick={() => removeVaultDocument(doc.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </td>
              <td className="px-5 py-3">
                <Badge variant="neutral">Dokument</Badge>
              </td>
            </tr>
          ))}
          {contracts.map((c) => (
            <tr key={c.id} className="hover:bg-surface-subtle">
              <td className="px-5 py-3 font-medium text-ink">{c.contract_number}</td>
              <td className="px-5 py-3 text-ink">{c.company?.name ?? "–"}</td>
              <td className="px-5 py-3 text-ink">
                {c.candidate ? `${c.candidate.first_name} ${c.candidate.last_name}` : "–"}
              </td>
              <td className="px-5 py-3 text-ink-muted">{formatDate(c.start_date)}</td>
              <td className="px-5 py-3 text-ink">{formatCurrency(c.fee, c.currency)}</td>
              <td className="px-5 py-3">
                <ContractDocuments
                  contractId={c.id}
                  contractNumber={c.contract_number}
                  companyName={c.company?.name}
                  documents={documentsByContract[c.id] ?? []}
                />
              </td>
              <td className="px-5 py-3">
                <Select
                  value={c.status}
                  onValueChange={(v) =>
                    startTransition(() => updateContractStatus(c.id, v as ContractStatus))
                  }
                  disabled={isPending}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue>
                      <Badge variant={statusLabels[c.status as ContractStatus].variant}>
                        {statusLabels[c.status as ContractStatus].label}
                      </Badge>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(statusLabels).map(([value, meta]) => (
                      <SelectItem key={value} value={value}>
                        {meta.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
