CREATE TYPE "public"."pending_settings_status" AS ENUM('pending', 'applied', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."settings_type" AS ENUM('twitter', 'linkedin', 'reddit', 'character');--> statement-breakpoint
CREATE TABLE "agents"."agent_pending_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"settings_type" "settings_type" NOT NULL,
	"settings" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"applied_at" timestamp,
	"status" "pending_settings_status" DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agents"."agent_pending_settings" ADD CONSTRAINT "agent_pending_settings_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_pending_settings_agent_id_idx" ON "agents"."agent_pending_settings" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "agent_pending_settings_status_idx" ON "agents"."agent_pending_settings" USING btree ("status");