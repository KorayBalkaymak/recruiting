import { getContracts, getFillableVacancies } from "@/lib/queries/contracts";
import { listContractDocumentsByIds } from "@/lib/contracts/contract-documents";
import { listContractVaultDocuments } from "@/lib/contracts/contract-vault";
import { ContractTable } from "@/components/vertraege/contract-table";
import { ContractVaultUpload } from "@/components/vertraege/contract-vault";
import { FillableVacancies } from "@/components/vertraege/fillable-vacancies";
import { PageHeader } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";

export default async function VertraegePage() {
  const [contracts, fillableVacancies, vaultDocuments] = await Promise.all([
    getContracts(),
    getFillableVacancies(),
    listContractVaultDocuments(),
  ]);
  const documentsByContract = await listContractDocumentsByIds(
    contracts.map((contract) => contract.id)
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Verträge"
        description="Lade ein Dokument hoch — es erscheint direkt unter Alle Verträge."
      />

      <FillableVacancies vacancies={fillableVacancies} />

      <Panel>
        <PanelHeader title="Alle Verträge">
          <ContractVaultUpload />
        </PanelHeader>
        <ContractTable
          contracts={contracts}
          documentsByContract={documentsByContract}
          vaultDocuments={vaultDocuments}
        />
      </Panel>
    </div>
  );
}
