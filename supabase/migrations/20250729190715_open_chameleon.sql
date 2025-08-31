DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'contact_type') THEN
        CREATE TYPE "public"."contact_type" AS ENUM('crm', 'user', 'inbound');
    END IF;
END$$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "contact_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"primary_contact_type" "contact_type" NOT NULL,
	"primary_contact_id" uuid NOT NULL,
	"linked_contact_type" "contact_type" NOT NULL,
	"linked_contact_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	"notes" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "unique_contact_link" UNIQUE("primary_contact_type","primary_contact_id","linked_contact_type","linked_contact_id")
);
--> statement-breakpoint
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'contact_links' 
                   AND constraint_name = 'contact_links_created_by_users_id_fk') THEN
        ALTER TABLE "contact_links" ADD CONSTRAINT "contact_links_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
    END IF;
END$$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_primary_idx" ON "contact_links" USING btree ("primary_contact_type","primary_contact_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_linked_idx" ON "contact_links" USING btree ("linked_contact_type","linked_contact_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_created_by_idx" ON "contact_links" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_created_at_idx" ON "contact_links" USING btree ("created_at");