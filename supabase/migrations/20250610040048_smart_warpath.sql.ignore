-- Create the table if it does not exist
CREATE TABLE IF NOT EXISTS "parsed_documents" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "business_id" uuid NOT NULL,
    "source_file_path" text NOT NULL,
    "source_file_name" text NOT NULL,
    "content" text NOT NULL,
    "summary" text,
    "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "parse_status" text DEFAULT 'pending' NOT NULL,
    "parse_error" text,
    "parsed_at" timestamp,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add the foreign key constraint only if it doesn't already exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'parsed_documents_business_id_businesses_id_fk'
    ) THEN
        ALTER TABLE "parsed_documents"
        ADD CONSTRAINT "parsed_documents_business_id_businesses_id_fk"
        FOREIGN KEY ("business_id")
        REFERENCES "public"."businesses"("id")
        ON DELETE CASCADE ON UPDATE NO ACTION;
    END IF;
END$$;
