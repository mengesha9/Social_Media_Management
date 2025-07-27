CREATE INDEX "meeting_assignments_meeting_id_idx" ON "meeting_assignments" USING btree ("meeting_id");--> statement-breakpoint
CREATE INDEX "meeting_assignments_user_id_idx" ON "meeting_assignments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "meeting_assignments_status_idx" ON "meeting_assignments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "meeting_assignments_created_at_idx" ON "meeting_assignments" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_user_unique" UNIQUE("meeting_id","user_id");