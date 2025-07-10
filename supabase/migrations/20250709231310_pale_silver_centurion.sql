CREATE TYPE "public"."agent_user_logs_level" AS ENUM('error', 'warn', 'info', 'other');--> statement-breakpoint
CREATE TABLE "agents"."agent_user_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid,
	"client" "agent_client" NOT NULL,
	"level" "agent_user_logs_level" NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agents"."agent_user_logs" ADD CONSTRAINT "agent_user_logs_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;