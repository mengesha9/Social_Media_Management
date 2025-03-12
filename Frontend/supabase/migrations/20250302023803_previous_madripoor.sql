ALTER TABLE "agent_metrics" ALTER COLUMN "likes_sent_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_metrics" ALTER COLUMN "posts_sent_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_metrics" ALTER COLUMN "replies_sent_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_metrics" ALTER COLUMN "reposts_sent_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_metrics" ALTER COLUMN "likes_received_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_metrics" ALTER COLUMN "replies_received_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_metrics" ALTER COLUMN "reposts_received_count" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "user_onboarding" ADD COLUMN "has_viewed_templates" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_onboarding" ADD COLUMN "has_monitored_agent" boolean DEFAULT false NOT NULL;