ALTER TABLE "onboarding" ADD COLUMN "post_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "like_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "reply_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "quote_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "repost_behavior" text DEFAULT 'approval' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "post_frequency" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "like_frequency" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "reply_frequency" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "quote_frequency" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "repost_frequency" integer DEFAULT 12 NOT NULL;