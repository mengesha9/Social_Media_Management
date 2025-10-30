ALTER TABLE "fireflies_users" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "team_analytics_daily" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_conversations_daily" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "fireflies_users" CASCADE;--> statement-breakpoint
DROP TABLE "team_analytics_daily" CASCADE;--> statement-breakpoint
DROP TABLE "user_conversations_daily" CASCADE;--> statement-breakpoint
ALTER TABLE "meetings" ALTER COLUMN "duration" SET DATA TYPE integer;--> statement-breakpoint
ALTER TABLE "meetings" ALTER COLUMN "date" SET DATA TYPE timestamp;--> statement-breakpoint
ALTER TABLE "meetings" ALTER COLUMN "created_at" SET DATA TYPE timestamp;--> statement-breakpoint
ALTER TABLE "meetings" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "meetings" ALTER COLUMN "updated_at" SET DATA TYPE timestamp;--> statement-breakpoint
ALTER TABLE "meetings" ALTER COLUMN "updated_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "linkedin_author_dump" ADD COLUMN IF NOT EXISTS "author_url" text;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN IF NOT EXISTS "daily_topics" jsonb DEFAULT 'null'::jsonb;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN IF NOT EXISTS "daily_engagement_rules" jsonb DEFAULT '[]'::jsonb;