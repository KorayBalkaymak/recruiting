import type { ContractStatus } from "@/types/supabase";

export type ContractListRow = {
  id: string;
  contract_number: string;
  status: ContractStatus;
  start_date: string | null;
  end_date: string | null;
  hourly_rate: number | null;
  fee: number | null;
  currency: string;
  created_at: string;
  company: { id: string; name: string | null } | null;
  candidate: { id: string; first_name: string | null; last_name: string | null } | null;
  vacancy: { id: string; title: string | null } | null;
};

export type ContractDocumentListItem = {
  id: string;
  contractId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

export type ContractVaultDocument = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};
