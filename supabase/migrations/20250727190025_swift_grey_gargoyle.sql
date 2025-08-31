CREATE INDEX IF NOT EXISTS "meeting_assignments_meeting_id_idx" ON "meeting_assignments" USING btree ("meeting_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_user_id_idx" ON "meeting_assignments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_status_idx" ON "meeting_assignments" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_created_at_idx" ON "meeting_assignments" USING btree ("created_at");--> statement-breakpoint
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_user_unique') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_user_unique" UNIQUE("meeting_id","user_id");
    END IF;
END$$;