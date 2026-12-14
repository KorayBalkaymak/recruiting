CREATE TABLE IF NOT EXISTS "vacancy_request_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vacancy_id" uuid NOT NULL REFERENCES "vacancies"("id") ON DELETE cascade,
	"storage_bucket" text NOT NULL,
	"storage_path" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vacancy_request_documents_bucket_path" UNIQUE("storage_bucket","storage_path")
);
CREATE INDEX IF NOT EXISTS "idx_vacancy_request_documents_vacancy" ON "vacancy_request_documents" ("vacancy_id");
