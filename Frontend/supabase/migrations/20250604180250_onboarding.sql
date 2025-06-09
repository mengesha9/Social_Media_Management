ALTER TABLE "businesses" RENAME COLUMN "brand_voice" TO "industry";--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "age_range_target" text NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "formality" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "creativity" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "educative" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "conversational" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "friendly" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "humorous" integer DEFAULT 50 NOT NULL;

ALTER TABLE "businesses" ALTER COLUMN "brand_type" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ALTER COLUMN "industry" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ALTER COLUMN "age_range_target" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ALTER COLUMN "vertical" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ALTER COLUMN "post_length" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ALTER COLUMN "perspective" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ALTER COLUMN "target_audience" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" DROP COLUMN "product_explanation";--> statement-breakpoint
ALTER TABLE "businesses" DROP COLUMN "agent_focus";