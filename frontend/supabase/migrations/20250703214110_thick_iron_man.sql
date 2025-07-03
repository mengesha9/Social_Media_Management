CREATE TYPE "public"."error_severity" AS ENUM('error', 'warning', 'info');--> statement-breakpoint
CREATE TABLE "agent_errors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"severity" "error_severity" DEFAULT 'error' NOT NULL,
	"data" jsonb NOT NULL,
	"error" text NOT NULL,
	"has_seen" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_errors" ADD CONSTRAINT "agent_errors_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_errors" ADD CONSTRAINT "agent_errors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;