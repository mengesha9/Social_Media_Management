CREATE TYPE "public"."overall_goals" AS ENUM('brand awareness', 'sales', 'funnel', 'account growth');--> statement-breakpoint
CREATE TYPE "public"."personal_or_brand" AS ENUM('personal', 'brand');--> statement-breakpoint
CREATE TYPE "public"."typical_post_length" AS ENUM('short', 'medium', 'long', 'no-preference');--> statement-breakpoint
CREATE TYPE "public"."generation_status" AS ENUM('pending', 'running', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "onboarding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"twitter_credentials" jsonb,
	"personal_or_brand" "personal_or_brand" NOT NULL,
	"name" text NOT NULL,
	"short_description" text,
	"background" text,
	"service_description" text,
	"location" text,
	"industry" text,
	"overall_goals" "overall_goals"[] DEFAULT '{}' NOT NULL,
	"audience_target" text,
	"target_funnel" text,
	"account_growth_goals" text,
	"product_description" text,
	"product_value_proposition" text,
	"promotional_message" text,
	"brand_awareness_features" text,
	"additional_goals" text,
	"phrases" text[] DEFAULT '{}' NOT NULL,
	"humor_scale" integer DEFAULT 50 NOT NULL,
	"sarcasm_scale" integer DEFAULT 50 NOT NULL,
	"imagination_scale" integer DEFAULT 50 NOT NULL,
	"optimism_scale" integer DEFAULT 50 NOT NULL,
	"empathy_scale" integer DEFAULT 50 NOT NULL,
	"humility_scale" integer DEFAULT 50 NOT NULL,
	"language_formality_scale" integer DEFAULT 50 NOT NULL,
	"language_concision_scale" integer DEFAULT 50 NOT NULL,
	"language_complexity_scale" integer DEFAULT 50 NOT NULL,
	"language_emoji_scale" integer DEFAULT 50 NOT NULL,
	"typical_post_length" integer[] DEFAULT '{15,50}' NOT NULL,
	"typical_reply_length" integer[] DEFAULT '{15,50}' NOT NULL,
	"additional_voice_info" text,
	"main_twitter_account" text,
	"other_twitter_accounts" text[] DEFAULT '{}' NOT NULL,
	"websites" text[] DEFAULT '{}' NOT NULL,
	"additional_references_info" text,

	"character_id" uuid,
	"generation_status" "generation_status" DEFAULT 'pending' NOT NULL,
	"generation_step_data" jsonb DEFAULT '{}' NOT NULL,
	"generation_errors" jsonb[] DEFAULT '{}' NOT NULL,
	"generation_started_at" timestamp,
	"generation_completed_at" timestamp,
	"generation_overall_progress" integer DEFAULT 0 NOT NULL,

	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "onboarding" ADD CONSTRAINT "onboarding_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;

ALTER TABLE "characters" ADD COLUMN "post_length_constraints" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "reply_length_constraints" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" DROP COLUMN "credentials";--> statement-breakpoint
ALTER TABLE "characters" DROP COLUMN "username";--> statement-breakpoint
ALTER TABLE "characters" DROP COLUMN "websites";--> statement-breakpoint
ALTER TABLE "characters" DROP COLUMN "error";--> statement-breakpoint
ALTER TABLE "characters" DROP COLUMN "finished_at";

ALTER TABLE "characters" ALTER COLUMN "system" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "bio" SET DEFAULT '{}';--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "lore" SET DEFAULT '{}';--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "adjectives" SET DEFAULT '{}';--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "knowledge" SET DEFAULT '{}';--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "post_examples" SET DEFAULT '{}';--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "topics" SET DEFAULT '{}';--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "post_length_constraints" SET DEFAULT '{"min":24,"max":280}'::jsonb;--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "reply_length_constraints" SET DEFAULT '{"min":24,"max":280}'::jsonb;--> statement-breakpoint
ALTER TABLE "characters" ALTER COLUMN "style" SET DEFAULT '{"all":[],"chat":[],"post":[]}'::jsonb;

ALTER TABLE "onboarding" ADD CONSTRAINT "onboarding_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;