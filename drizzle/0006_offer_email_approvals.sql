CREATE TABLE IF NOT EXISTS "offer_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vacancy_id" uuid NOT NULL REFERENCES "vacancies"("id") ON DELETE cascade,
	"company_id" uuid REFERENCES "companies"("id") ON DELETE set null,
	"candidate_id" uuid REFERENCES "candidates"("id") ON DELETE set null,
	"offer_calculation_id" uuid REFERENCES "offers_calculations"("id") ON DELETE set null,
	"created_by" uuid NOT NULL REFERENCES "profiles"("id"),
	"version" integer DEFAULT 1 NOT NULL,
	"content_fingerprint" text NOT NULL,
	"recipient_email" text NOT NULL,
	"recipient_name" text,
	"company_name" text,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"offer_details" text DEFAULT '' NOT NULL,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"kam_status" text DEFAULT 'pending' NOT NULL,
	"kam_decided_by" uuid REFERENCES "profiles"("id"),
	"kam_decided_at" timestamp with time zone,
	"kam_reason" text,
	"gl_status" text DEFAULT 'pending' NOT NULL,
	"gl_decided_by" uuid REFERENCES "profiles"("id"),
	"gl_decided_at" timestamp with time zone,
	"gl_reason" text,
	"submitted_at" timestamp with time zone,
	"send_lock_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"sent_by" uuid REFERENCES "profiles"("id"),
	"resend_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offer_emails_kam_status" CHECK ("kam_status" in ('pending', 'approved', 'rejected')),
	CONSTRAINT "offer_emails_gl_status" CHECK ("gl_status" in ('pending', 'approved', 'rejected'))
);

CREATE INDEX IF NOT EXISTS "idx_offer_emails_vacancy" ON "offer_emails" ("vacancy_id");
CREATE UNIQUE INDEX IF NOT EXISTS "offer_emails_one_open_per_vacancy" ON "offer_emails" ("vacancy_id") WHERE "sent_at" is null;

CREATE TABLE IF NOT EXISTS "offer_email_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_email_id" uuid NOT NULL REFERENCES "offer_emails"("id") ON DELETE cascade,
	"version" integer NOT NULL,
	"content_fingerprint" text NOT NULL,
	"seat" text NOT NULL,
	"decision" text NOT NULL,
	"reason" text,
	"actor_id" uuid NOT NULL REFERENCES "profiles"("id"),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offer_email_decisions_seat" CHECK ("seat" in ('kam', 'geschaeftsleitung')),
	CONSTRAINT "offer_email_decisions_decision" CHECK ("decision" in ('approved', 'rejected'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "offer_email_decisions_version_seat" ON "offer_email_decisions" ("offer_email_id", "version", "seat");
CREATE INDEX IF NOT EXISTS "idx_offer_email_decisions_email" ON "offer_email_decisions" ("offer_email_id");
