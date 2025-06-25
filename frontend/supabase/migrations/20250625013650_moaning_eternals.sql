ALTER TABLE "temp_post_feedback_display" ADD COLUMN "character_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "temp_post_feedback_display" ADD CONSTRAINT "temp_post_feedback_display_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temp_post_feedback_display" DROP COLUMN "display";--> statement-breakpoint
ALTER TABLE "temp_post_feedback_display" DROP COLUMN "adjective_examples";