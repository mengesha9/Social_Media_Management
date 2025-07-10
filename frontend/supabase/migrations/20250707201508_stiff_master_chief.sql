CREATE TABLE "agents"."agent_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid,
	"settings" jsonb DEFAULT '{"postBehavior":"approval","replyBehavior":"approval","reactionBehavior":"approval","maxPostsPerWeek":1,"maxRepliesPerWeek":1,"maxReactionsPerWeek":1}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agents"."agent_settings" ADD CONSTRAINT "agent_settings_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;