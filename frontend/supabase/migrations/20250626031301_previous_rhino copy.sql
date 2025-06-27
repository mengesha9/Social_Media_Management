ALTER TABLE "onboarding" ALTER COLUMN "notify_user_on_complete" SET DEFAULT false;
ALTER TABLE "temp_post_feedback_display" ADD COLUMN "character_id" uuid NOT NULL;
ALTER TABLE "temp_post_feedback_display" ADD CONSTRAINT "temp_post_feedback_display_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE no action ON UPDATE no action;