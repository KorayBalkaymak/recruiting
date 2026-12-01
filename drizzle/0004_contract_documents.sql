CREATE TABLE IF NOT EXISTS "contract_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contract_id" uuid NOT NULL REFERENCES "contracts"("id") ON DELETE cascade,
	"storage_bucket" text NOT NULL,
	"storage_path" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"uploaded_by_profile_id" uuid REFERENCES "profiles"("id"),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contract_documents_bucket_path" UNIQUE("storage_bucket","storage_path")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_contract_documents_contract" ON "contract_documents" USING btree ("contract_id");
