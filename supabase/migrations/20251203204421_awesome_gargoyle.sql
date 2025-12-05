CREATE TYPE "public"."agent_type" AS ENUM('engagement_only', 'full_access');--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "type" "agent_type" DEFAULT 'engagement_only' NOT NULL;