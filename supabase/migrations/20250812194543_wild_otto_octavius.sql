CREATE TYPE "public"."assignment_status" AS ENUM('pending', 'assigned', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."assignment_type" AS ENUM('auto', 'manual');--> statement-breakpoint
CREATE TYPE "public"."contact_type" AS ENUM('crm', 'user', 'inbound');--> statement-breakpoint
CREATE TABLE "meeting_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"meeting_id" uuid NOT NULL,
	"user_id" uuid,
	"contact_id" uuid,
	"status" "assignment_status" DEFAULT 'pending' NOT NULL,
	"assignment_type" "assignment_type",
	"candidate_emails" text[],
	"assigned_at" timestamp,
	"assigned_by" uuid,
	"reviewed_at" timestamp,
	"reviewed_by" uuid,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "meeting_user_unique" UNIQUE("meeting_id","user_id"),
	CONSTRAINT "meeting_contact_unique" UNIQUE("meeting_id","contact_id")
);
--> statement-breakpoint
CREATE TABLE "contact_links" (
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
ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_links" ADD CONSTRAINT "contact_links_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "meeting_assignments_meeting_id_idx" ON "meeting_assignments" USING btree ("meeting_id");--> statement-breakpoint
CREATE INDEX "meeting_assignments_user_id_idx" ON "meeting_assignments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "meeting_assignments_contact_id_idx" ON "meeting_assignments" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "meeting_assignments_status_idx" ON "meeting_assignments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "meeting_assignments_created_at_idx" ON "meeting_assignments" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "contact_links_primary_idx" ON "contact_links" USING btree ("primary_contact_type","primary_contact_id");--> statement-breakpoint
CREATE INDEX "contact_links_linked_idx" ON "contact_links" USING btree ("linked_contact_type","linked_contact_id");--> statement-breakpoint
CREATE INDEX "contact_links_created_by_idx" ON "contact_links" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "contact_links_created_at_idx" ON "contact_links" USING btree ("created_at");