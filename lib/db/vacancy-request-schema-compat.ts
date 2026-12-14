import "server-only";

import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

const globalForCompat = globalThis as unknown as { cmsVacancyRequestDocsReady?: boolean };

export async function ensureVacancyRequestDocumentsTable() {
  if (globalForCompat.cmsVacancyRequestDocsReady) return;
  const db = getDb();
  await db.execute(sql`
    create table if not exists vacancy_request_documents (
      id uuid primary key default gen_random_uuid(),
      vacancy_id uuid not null references vacancies(id) on delete cascade,
      storage_bucket text not null,
      storage_path text not null,
      file_name text not null,
      mime_type text not null,
      size_bytes bigint not null,
      created_at timestamptz not null default now(),
      constraint vacancy_request_documents_bucket_path unique (storage_bucket, storage_path)
    )
  `);
  await db.execute(sql`
    create index if not exists idx_vacancy_request_documents_vacancy
    on vacancy_request_documents (vacancy_id)
  `);
  globalForCompat.cmsVacancyRequestDocsReady = true;
}
