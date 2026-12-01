import { getContracts, getFillableVacancies } from "@/lib/queries/contracts";
import { listContractDocumentsByIds } from "@/lib/contracts/contract-documents";
import { listContractVaultDocuments } from "@/lib/contracts/contract-vault";
import { ContractTable } from "@/components/vertraege/contract-table";
import { ContractVaultUpload } from "@/components/vertraege/contract-vault";
import { FillableVacancies } from "@/components/vertraege/fillable-vacancies";
import { DeskHero } from "@/components/ui/desk-hero";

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
      <DeskHero
        kicker="Abschluss"
        title="Verträge"
        description="Dokumente ablegen und Verträge aus besetzten Vakanzen führen — alles an einem Ort."
      >
        <ContractVaultUpload />
      </DeskHero>

      <FillableVacancies vacancies={fillableVacancies} />

      <section className="overflow-hidden border border-[#E8E4DC] bg-white">
        <div className="flex items-center justify-between bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-4 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white">Alle Verträge</p>
          <p className="text-[11px] text-[#E4572E]">
            {contracts.length + vaultDocuments.length} sichtbar
          </p>
        </div>
        <ContractTable
          contracts={contracts}
          documentsByContract={documentsByContract}
          vaultDocuments={vaultDocuments}
        />
      </section>
    </div>
  );
}
