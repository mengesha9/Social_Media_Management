

ALTER TYPE "public"."action_type" ADD VALUE 'quote' BEFORE 'reply';--> statement-breakpoint

--> statement-breakpoint
ALTER TABLE "actions" DROP CONSTRAINT "actions_agent_id_agent_data_id_fk";
--> statement-breakpoint

ALTER TABLE "actions" ADD CONSTRAINT "actions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;