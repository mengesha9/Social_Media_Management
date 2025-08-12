ALTER TABLE "meeting_assignments" ADD COLUMN "contact_id" uuid;--> statement-breakpoint
ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "meeting_assignments_contact_id_idx" ON "meeting_assignments" USING btree ("contact_id");--> statement-breakpoint
ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_contact_unique" UNIQUE("meeting_id","contact_id");