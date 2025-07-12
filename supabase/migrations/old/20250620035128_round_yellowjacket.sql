CREATE TYPE "public"."brand_type" AS ENUM('personal', 'business');--> statement-breakpoint
CREATE TYPE "public"."post_length" AS ENUM('short', 'medium', 'long', 'no-preference');--> statement-breakpoint
CREATE TYPE "public"."post_perspective" AS ENUM('first-person', 'third-person', 'no-preference');--> statement-breakpoint
CREATE TABLE "onboarding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"twitter_credentials" jsonb,
	"brand_type" "brand_type" NOT NULL,
	"brand_name" text NOT NULL,
	"brand_website_url" text,
	"brand_industry" text NOT NULL,
	"age_range_target" text NOT NULL,
	"post_length_preference" "post_length" NOT NULL,
	"post_perspective_preference" "post_perspective" NOT NULL,
	"topic_preference" text,
	"target_audience" text,
	"if_selling_description" text,
	"should_convert_if_so_how" text,
	"other_audience_information" text,
	"formality" integer DEFAULT 50 NOT NULL,
	"creativity" integer DEFAULT 50 NOT NULL,
	"educative" integer DEFAULT 50 NOT NULL,
	"conversational" integer DEFAULT 50 NOT NULL,
	"friendly" integer DEFAULT 50 NOT NULL,
	"humorous" integer DEFAULT 50 NOT NULL,
	"inspiration_websites" text[] DEFAULT '{}' NOT NULL,
	"inspiration_accounts" text[] DEFAULT '{}' NOT NULL,
	"inspiration_files" jsonb[] DEFAULT '{}' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

ALTER TABLE "post_feedback" ALTER COLUMN "was_approved" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD CONSTRAINT "onboarding_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
