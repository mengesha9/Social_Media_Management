
ALTER TABLE "businesses" RENAME COLUMN "brand_voice" TO "industry";--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "age_range_target" text NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "formality" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "creativity" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "educative" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "conversational" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "friendly" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "humorous" integer DEFAULT 50 NOT NULL;