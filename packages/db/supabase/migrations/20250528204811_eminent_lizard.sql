CREATE TYPE "public"."avg_cont_val_enum" AS ENUM('monthly', 'yearly');--> statement-breakpoint
CREATE TYPE "public"."annual_rec_rev_enum" AS ENUM('monthly', 'yearly');--> statement-breakpoint
CREATE TYPE "public"."lifetime_val_enum" AS ENUM('monthly', 'yearly');--> statement-breakpoint
CREATE TABLE "business_financials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid,
	"annual_recurring_revenue" "annual_rec_rev_enum" NOT NULL,
	"average_contract_value" "avg_cont_val_enum" NOT NULL,
	"lifetime_value" "lifetime_val_enum" NOT NULL,
	"referral_source" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"name" text NOT NULL,
	"website" text,
	"brand_type" text NOT NULL,
	"brand_voice" text NOT NULL,
	"vertical" text NOT NULL,
	"post_length" text NOT NULL,
	"perspective" text NOT NULL,
	"target_audience" text NOT NULL,
	"conversion_funnel" text NOT NULL,
	"product_description" text NOT NULL,
	"audience_information" text NOT NULL,
	"pitch_directions" text NOT NULL,
	"product_explanation" text NOT NULL,
	"agent_focus" text NOT NULL,
	"competitor" text NOT NULL,
	"contact_list" text NOT NULL,
	"inspiration_websites" text[] DEFAULT '{}' NOT NULL,
	"inspiration_accounts" text[] DEFAULT '{}' NOT NULL,
	"inspiration_files" text[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inbound_contact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"location" "inbound_location" NOT NULL,
	"email" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"company_name" text,
	"job_title" text,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_tracking" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "business_goals" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "landing_contact" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_email_footer" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_onboarding" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "agent_auth" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "agent_background_data" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "agent_behavior_limits" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "agent_data" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "templates" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "subscriptions" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "blog_categories" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content_blocks" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pages" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "blog_related_posts" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sections" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "blog_tags" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "blog_user_profiles" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "blog_users" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "blogs" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tags_library" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "business_metrics" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_cookies" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP VIEW "public"."page_content";--> statement-breakpoint
DROP TABLE "business_goals" CASCADE;--> statement-breakpoint
DROP TABLE "landing_contact" CASCADE;--> statement-breakpoint
DROP TABLE "user_email_footer" CASCADE;--> statement-breakpoint
DROP TABLE "user_onboarding" CASCADE;--> statement-breakpoint
DROP TABLE "agent_auth" CASCADE;--> statement-breakpoint
DROP TABLE "agent_background_data" CASCADE;--> statement-breakpoint
DROP TABLE "agent_behavior_limits" CASCADE;--> statement-breakpoint
DROP TABLE "agent_data" CASCADE;--> statement-breakpoint
DROP TABLE "templates" CASCADE;--> statement-breakpoint
DROP TABLE "subscriptions" CASCADE;--> statement-breakpoint
DROP TABLE "blog_categories" CASCADE;--> statement-breakpoint
DROP TABLE "content_blocks" CASCADE;--> statement-breakpoint
DROP TABLE "pages" CASCADE;--> statement-breakpoint
DROP TABLE "blog_related_posts" CASCADE;--> statement-breakpoint
DROP TABLE "sections" CASCADE;--> statement-breakpoint
DROP TABLE "blog_tags" CASCADE;--> statement-breakpoint
DROP TABLE "blog_user_profiles" CASCADE;--> statement-breakpoint
DROP TABLE "blog_users" CASCADE;--> statement-breakpoint
DROP TABLE "blogs" CASCADE;--> statement-breakpoint
DROP TABLE "tags_library" CASCADE;--> statement-breakpoint
DROP TABLE "business_metrics" CASCADE;--> statement-breakpoint
DROP TABLE "user_cookies" CASCADE;--> statement-breakpoint
ALTER TABLE "onboarding_process" DROP CONSTRAINT "onboarding_process_agent_id_agent_data_id_fk";
--> statement-breakpoint
ALTER TABLE "onboarding_process" DROP CONSTRAINT "onboarding_process_business_goals_id_business_goals_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_metrics" DROP CONSTRAINT "agent_metrics_agent_id_agent_data_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_runtime_sessions" DROP CONSTRAINT "agent_runtime_sessions_agent_id_agent_data_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_shutdown_events" DROP CONSTRAINT "agent_shutdown_events_agent_id_agent_data_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_top_tweets" DROP CONSTRAINT "agent_top_tweets_agent_id_agent_data_id_fk";
--> statement-breakpoint
ALTER TABLE "ongoing_agent_runtime_sessions" DROP CONSTRAINT "ongoing_agent_runtime_sessions_agent_id_agent_data_id_fk";
--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "credentials" jsonb;--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD COLUMN "business_id" uuid;--> statement-breakpoint
ALTER TABLE "business_financials" ADD CONSTRAINT "business_financials_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_tracking" ADD CONSTRAINT "user_tracking_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD CONSTRAINT "onboarding_process_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD CONSTRAINT "onboarding_process_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_metrics" ADD CONSTRAINT "agent_metrics_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_runtime_sessions" ADD CONSTRAINT "agent_runtime_sessions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_shutdown_events" ADD CONSTRAINT "agent_shutdown_events_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_top_tweets" ADD CONSTRAINT "agent_top_tweets_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ongoing_agent_runtime_sessions" ADD CONSTRAINT "ongoing_agent_runtime_sessions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_process" DROP COLUMN "business_goals_id";--> statement-breakpoint
ALTER TABLE "onboarding_process" DROP COLUMN "is_registered";--> statement-breakpoint
ALTER TABLE "onboarding_process" DROP COLUMN "is_week_one_complete";--> statement-breakpoint
ALTER TABLE "public"."users" ALTER COLUMN "plan" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."user_plans";--> statement-breakpoint
CREATE TYPE "public"."user_plans" AS ENUM('free', 'monthly');--> statement-breakpoint
ALTER TABLE "public"."users" ALTER COLUMN "plan" SET DATA TYPE "public"."user_plans" USING "plan"::"public"."user_plans";--> statement-breakpoint
DROP TYPE "public"."agent_clients";--> statement-breakpoint
DROP TYPE "public"."agent_model_providers";--> statement-breakpoint
DROP TYPE "public"."payment_status";--> statement-breakpoint
DROP TYPE "public"."subscription_status";--> statement-breakpoint
DROP TYPE "public"."block_type";--> statement-breakpoint
DROP TYPE "public"."content_block_type";--> statement-breakpoint
DROP TYPE "public"."content_type";