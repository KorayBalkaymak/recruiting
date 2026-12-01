import { getContracts, getFillableVacancies } from "@/lib/queries/contracts";
import { listContractDocumentsByIds } from "@/lib/contracts/contract-documents";
import { listContractVaultDocuments } from "@/lib/contracts/contract-vault";
import { ContractTable } from "@/components/vertraege/contract-table";
import { ContractVault } from "@/components/vertraege/contract-vault";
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
        description="Dokumente hier ablegen. Sie bleiben auf dieser Seite gespeichert — auch ohne angelegten Vertrag."
      />

      <ContractVault documents={vaultDocuments} />

      <FillableVacancies vacancies={fillableVacancies} />

      <Panel>
        <PanelHeader title="Alle Verträge" />
        <ContractTable contracts={contracts} documentsByContract={documentsByContract} />
      </Panel>
    </div>
  );
}
