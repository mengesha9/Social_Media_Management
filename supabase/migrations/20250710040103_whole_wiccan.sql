CREATE TYPE "public"."agent_status" AS ENUM('running', 'starting', 'stopped');--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "status" "agent_status" DEFAULT 'stopped' NOT NULL;--> statement-breakpoint
ALTER TABLE "agents"."agents" DROP COLUMN "is_running";