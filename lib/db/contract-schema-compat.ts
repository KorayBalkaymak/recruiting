import "server-only";

import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

const globalForCompat = globalThis as unknown as {
  cmsContractDocumentsReady?: boolean;
  cmsContractVaultReady?: boolean;
};

/** Production may not have run a dedicated contract-documents migration yet. */
export async function ensureContractDocumentsTable() {
  if (globalForCompat.cmsContractDocumentsReady) return;
  const db = getDb();
  await db.execute(sql`
    create table if not exists contract_documents (
      id uuid primary key default gen_random_uuid(),
      contract_id uuid not null references contracts(id) on delete cascade,
      storage_bucket text not null,
      storage_path text not null,
      file_name text not null,
      mime_type text not null,
      size_bytes bigint not null,
      uploaded_by_profile_id uuid references profiles(id),
      created_at timestamptz not null default now(),
      constraint contract_documents_bucket_path unique (storage_bucket, storage_path)
    )
  `);
  await db.execute(sql`
    create index if not exists idx_contract_documents_contract
    on contract_documents (contract_id)
  `);
  globalForCompat.cmsContractDocumentsReady = true;
}

/** Page-level contract vault — independent of existing contract rows. */
export async function ensureContractVaultTable() {
  if (globalForCompat.cmsContractVaultReady) return;
  const db = getDb();
  await db.execute(sql`
    create table if not exists contract_vault_documents (
      id uuid primary key default gen_random_uuid(),
      storage_bucket text not null,
      storage_path text not null,
      file_name text not null,
      mime_type text not null,
      size_bytes bigint not null,
      uploaded_by_profile_id uuid references profiles(id),
      created_at timestamptz not null default now(),
      constraint contract_vault_documents_bucket_path unique (storage_bucket, storage_path)
    )
  `);
  globalForCompat.cmsContractVaultReady = true;
}
