import "server-only";

import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

const globalForCompat = globalThis as unknown as {
  cmsOfferEmailTablesReady?: boolean;
};

export async function ensureOfferEmailTables() {
  if (globalForCompat.cmsOfferEmailTablesReady) return;
  const db = getDb();
  await db.execute(sql`
    create table if not exists offer_emails (
      id uuid primary key default gen_random_uuid(),
      vacancy_id uuid not null references vacancies(id) on delete cascade,
      company_id uuid references companies(id) on delete set null,
      candidate_id uuid references candidates(id) on delete set null,
      offer_calculation_id uuid references offers_calculations(id) on delete set null,
      created_by uuid not null references profiles(id),
      version integer not null default 1,
      content_fingerprint text not null,
      recipient_email text not null,
      recipient_name text,
      company_name text,
      subject text not null,
      body text not null,
      offer_details text not null default '',
      attachments jsonb not null default '[]'::jsonb,
      kam_status text not null default 'pending',
      kam_decided_by uuid references profiles(id),
      kam_decided_at timestamptz,
      kam_reason text,
      gl_status text not null default 'pending',
      gl_decided_by uuid references profiles(id),
      gl_decided_at timestamptz,
      gl_reason text,
      submitted_at timestamptz,
      send_lock_at timestamptz,
      sent_at timestamptz,
      sent_by uuid references profiles(id),
      resend_id text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      constraint offer_emails_kam_status check (kam_status in ('pending', 'approved', 'rejected')),
      constraint offer_emails_gl_status check (gl_status in ('pending', 'approved', 'rejected'))
    )
  `);
  await db.execute(sql`
    create index if not exists idx_offer_emails_vacancy on offer_emails (vacancy_id)
  `);
  await db.execute(sql`
    create unique index if not exists offer_emails_one_open_per_vacancy
    on offer_emails (vacancy_id)
    where sent_at is null
  `);
  await db.execute(sql`
    create table if not exists offer_email_decisions (
      id uuid primary key default gen_random_uuid(),
      offer_email_id uuid not null references offer_emails(id) on delete cascade,
      version integer not null,
      content_fingerprint text not null,
      seat text not null,
      decision text not null,
      reason text,
      actor_id uuid not null references profiles(id),
      created_at timestamptz not null default now(),
      constraint offer_email_decisions_seat check (seat in ('kam', 'geschaeftsleitung')),
      constraint offer_email_decisions_decision check (decision in ('approved', 'rejected'))
    )
  `);
  await db.execute(sql`
    create unique index if not exists offer_email_decisions_version_seat
    on offer_email_decisions (offer_email_id, version, seat)
  `);
  await db.execute(sql`
    create index if not exists idx_offer_email_decisions_email on offer_email_decisions (offer_email_id)
  `);
  globalForCompat.cmsOfferEmailTablesReady = true;
}
