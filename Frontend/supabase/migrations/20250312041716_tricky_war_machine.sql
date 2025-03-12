ALTER TABLE "subscriptions" ADD COLUMN "minutes_used" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "last_usage_sync" timestamp DEFAULT now() NOT NULL;