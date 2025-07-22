ALTER TABLE "characters" ADD COLUMN "previous_id" uuid;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "feedback_applied" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_previous_id_characters_id_fk" FOREIGN KEY ("previous_id") REFERENCES "public"."characters"("id") ON DELETE set null ON UPDATE no action;