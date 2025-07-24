BEGIN;
-- Create new types first (skip user_plans as it already exists)
CREATE TYPE "public"."billing_intervals" AS ENUM('monthly', 'yearly');
CREATE TYPE "public"."platform" AS ENUM('twitter', 'linkedin');
CREATE TYPE "public"."support_type" AS ENUM('Bug', 'Question', 'Complaint', 'Feature Request', 'Other');
-- Create tweet_dump table
CREATE TABLE "tweet_dump" (
    "id" text PRIMARY KEY NOT NULL,
    "posted_at" timestamp NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    "media" jsonb,
    "bookmark_count" integer,
    "like_count" integer,
    "quote_count" integer,
    "reply_count" integer,
    "retweet_count" integer,
    "view_count" integer,
    "author_id" text NOT NULL,
    "url" text NOT NULL,
    "quoted_tweet_id" text,
    "full_text" text DEFAULT '' NOT NULL,
    CONSTRAINT "tweet_dump_id_author_id_unique" UNIQUE("id","author_id")
);
CREATE INDEX "tweet_dump_author_id_idx" ON "tweet_dump" USING btree ("author_id");
-- Update users table (handle existing user_plans enum)
-- First, remove the default value and convert to text to allow modification
ALTER TABLE "users"
    ALTER COLUMN "plan" DROP DEFAULT,
    ALTER COLUMN "plan" TYPE text;
-- Add new columns only if they don't exist
DO $$
BEGIN
    -- Add trial_started_at if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'trial_started_at') THEN
        ALTER TABLE "users" ADD COLUMN "trial_started_at" timestamp;
    END IF;
    -- Add trial_ends_at if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'trial_ends_at') THEN
        ALTER TABLE "users" ADD COLUMN "trial_ends_at" timestamp;
    END IF;
    -- Add has_used_trial if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'has_used_trial') THEN
        ALTER TABLE "users" ADD COLUMN "has_used_trial" boolean DEFAULT false NOT NULL;
    END IF;
    -- Add billing_interval if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'billing_interval') THEN
        ALTER TABLE "users" ADD COLUMN "billing_interval" "billing_intervals" DEFAULT 'monthly' NOT NULL;
    END IF;
    -- Add concurrent_agent_limit if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'concurrent_agent_limit') THEN
        ALTER TABLE "users" ADD COLUMN "concurrent_agent_limit" integer DEFAULT 0 NOT NULL;
    END IF;
END $$;
-- Drop the old enum type and create new one
DROP TYPE "public"."user_plans";
CREATE TYPE "public"."user_plans" AS ENUM('free', 'trial', 'standard', 'pro');
-- Convert back to enum with proper mapping
ALTER TABLE "users"
    ALTER COLUMN "plan" TYPE "public"."user_plans"
        USING CASE
            WHEN "plan" = 'free' THEN 'free'::"public"."user_plans"
            WHEN "plan" = 'hourly' THEN 'pro'::"public"."user_plans"  -- Map hourly to pro
            WHEN "plan" = 'monthly' THEN 'pro'::"public"."user_plans"      -- Map monthly to pro
            WHEN "plan" = 'trial' THEN 'trial'::"public"."user_plans"
            WHEN "plan" = 'standard' THEN 'standard'::"public"."user_plans"
            WHEN "plan" = 'pro' THEN 'pro'::"public"."user_plans"
            ELSE 'free'::"public"."user_plans"
        END,
    ALTER COLUMN "plan" SET DEFAULT 'free'::"public"."user_plans";
-- Update agents.credentials table
ALTER TABLE "agents"."credentials"
    ADD COLUMN "last_error" jsonb,
    ALTER COLUMN "client" TYPE "public"."agent_client" USING "client"::"public"."agent_client";
-- Update actions table
ALTER TABLE "actions"
    ALTER COLUMN "client" TYPE "public"."agent_client" USING "client"::"public"."agent_client";
-- Update agents.agents table
ALTER TABLE "agents"."agents"
    ALTER COLUMN "client" TYPE "public"."agent_client" USING "client"::"public"."agent_client",
    ADD COLUMN "status_reason" text,
    ADD COLUMN "is_draft" boolean DEFAULT false NOT NULL,
    DROP CONSTRAINT "agents_credentials_id_credentials_id_fk",
    ADD CONSTRAINT "agents_credentials_id_credentials_id_fk"
        FOREIGN KEY ("credentials_id")
        REFERENCES "agents"."credentials" ("id")
        ON DELETE set null ON UPDATE no action;
-- Update characters table
ALTER TABLE "characters"
    ADD COLUMN "previous_id" uuid,
    ADD COLUMN "feedback_applied" text[] DEFAULT '{}' NOT NULL,
    ADD COLUMN "agent_id" uuid,
    ADD CONSTRAINT "characters_previous_id_characters_id_fk"
        FOREIGN KEY ("previous_id")
        REFERENCES "public"."characters"("id")
        ON DELETE set null ON UPDATE no action,
    ADD CONSTRAINT "characters_agent_id_agents_id_fk"
        FOREIGN KEY ("agent_id")
        REFERENCES "agents"."agents"("id")
        ON DELETE cascade ON UPDATE no action;
-- Recreate brigs table
DROP TABLE IF EXISTS "public"."brigs";
CREATE TABLE "public"."brigs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "agent_id" uuid NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "mbti" text NOT NULL,
    "energy" text,
    "mind" text,
    "nature" text,
    "tactics" text,
    "identity" text,
    "responses" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "personality" text,
    "role" text
);
ALTER TABLE "public"."brigs"
    ADD CONSTRAINT "brigs_agent_id_agents_id_fk"
    FOREIGN KEY ("agent_id")
    REFERENCES "agents"."agents"("id")
    ON DELETE cascade ON UPDATE no action;
-- Create image_uploads table
CREATE TABLE IF NOT EXISTS "image_uploads" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "agent_id" uuid,
    "name" text NOT NULL,
    "path" text NOT NULL,
    "size" integer NOT NULL,
    "ai_summary" jsonb,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    "can_use" boolean DEFAULT true NOT NULL
);
-- Add agent_id column if it doesn't exist (for existing tables)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'image_uploads' AND column_name = 'agent_id') THEN
        ALTER TABLE "image_uploads" ADD COLUMN "agent_id" uuid;
    END IF;
END $$;
ALTER TABLE "image_uploads"
    ADD CONSTRAINT "image_uploads_agent_id_agents_id_fk"
    FOREIGN KEY ("agent_id")
    REFERENCES "agents"."agents"("id")
    ON DELETE cascade ON UPDATE no action;
-- Update onboarding table
ALTER TABLE "onboarding"
    ADD COLUMN "platform" "platform" DEFAULT 'twitter' NOT NULL,
    ADD COLUMN "agent_id" uuid,
    ADD COLUMN "professional_title" text,
    ADD COLUMN "company_or_organization" text,
    ADD COLUMN "years_of_experience" text,
    ADD COLUMN "thought_leadership_focus" text,
    ADD COLUMN "professional_objectives" text,
    ADD COLUMN "content_strategy" text,
    ADD COLUMN "communication_approach" text,
    ADD COLUMN "professional_tone" text,
    ADD COLUMN "content_types" text,
    ADD COLUMN "comment_style" text,
    ADD COLUMN "storytelling_approach" text,
    ADD COLUMN "thought_leadership_style" text,
    ADD COLUMN "linkedin_influencers" text,
    ADD COLUMN "people_to_emulate" text,
    ADD COLUMN "competitors" text,
    ADD COLUMN "other_websites" text,
    ALTER COLUMN "generation_step_data" SET DEFAULT '[]'::jsonb,
    ADD CONSTRAINT "onboarding_agent_id_agents_id_fk"
        FOREIGN KEY ("agent_id")
        REFERENCES "agents"."agents"("id")
        ON DELETE cascade ON UPDATE no action;
-- Update existing onboarding records to link with agents
UPDATE "onboarding"
SET "agent_id" = (
    SELECT a.id
    FROM "agents"."agents" a
    WHERE a.user_id = "onboarding".user_id
    AND a.character_id = "onboarding".character_id
    LIMIT 1
)
WHERE "character_id" IS NOT NULL;
-- Update temp_post_feedback_display table
ALTER TABLE "temp_post_feedback_display"
    ADD COLUMN "agent_id" uuid NOT NULL,
    ADD CONSTRAINT "temp_post_feedback_display_agent_id_agents_id_fk"
        FOREIGN KEY ("agent_id")
        REFERENCES "agents"."agents"("id")
        ON DELETE cascade ON UPDATE no action;
-- Create support table
CREATE TABLE "support" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid,
    "message" text,
    "status" text DEFAULT 'pending' NOT NULL,
    "support_type" "support_type" DEFAULT 'Other' NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
);
ALTER TABLE "support"
    ADD CONSTRAINT "support_user_id_users_id_fk"
        FOREIGN KEY ("user_id")
        REFERENCES "public"."users"("id")
        ON DELETE no action ON UPDATE no action;
COMMIT;