DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'meeting_assignments' 
                   AND column_name = 'contact_id') THEN
        ALTER TABLE "meeting_assignments" ADD COLUMN "contact_id" uuid;
    END IF;
END$$;--> statement-breakpoint
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_assignments_contact_id_crm_contacts_id_fk') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
END$$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_contact_id_idx" ON "meeting_assignments" USING btree ("contact_id");--> statement-breakpoint
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_contact_unique') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_contact_unique" UNIQUE("meeting_id","contact_id");
    END IF;
END$$;