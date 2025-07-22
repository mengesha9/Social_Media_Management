ALTER TABLE "image_uploads" DROP CONSTRAINT "image_uploads_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "image_uploads" ADD COLUMN "agent_id" uuid;--> statement-breakpoint
ALTER TABLE "image_uploads" ADD CONSTRAINT "image_uploads_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_uploads" DROP COLUMN "user_id";