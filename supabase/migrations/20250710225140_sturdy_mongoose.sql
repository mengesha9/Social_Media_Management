ALTER TABLE "user_metadata" ADD COLUMN "timezone" text DEFAULT 'America/New_York' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "timezone";
