ALTER TABLE "agent_metrics" ADD COLUMN "quotes_sent_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_metrics" DROP COLUMN "client";--> statement-breakpoint
ALTER TABLE "agent_metrics" DROP COLUMN "following_count";--> statement-breakpoint
ALTER TABLE "agent_metrics" DROP COLUMN "likes_received_count";--> statement-breakpoint
ALTER TABLE "agent_metrics" DROP COLUMN "replies_received_count";--> statement-breakpoint
ALTER TABLE "agent_metrics" DROP COLUMN "reposts_received_count";