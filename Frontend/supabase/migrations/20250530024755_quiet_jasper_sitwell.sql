ALTER TABLE "agent_metrics" ADD COLUMN "follower_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_metrics" ADD COLUMN "following_count" integer DEFAULT 0 NOT NULL;