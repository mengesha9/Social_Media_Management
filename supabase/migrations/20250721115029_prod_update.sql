BEGIN;

-- Create new types first (skip if they already exist)
DO $$ BEGIN
    CREATE TYPE "public"."billing_intervals" AS ENUM('monthly', 'yearly');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "public"."platform" AS ENUM('twitter', 'linkedin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "public"."support_type" AS ENUM('Bug', 'Question', 'Complaint', 'Feature Request', 'Other');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create tweet_dump table (skip if exists)
CREATE TABLE IF NOT EXISTS "tweet_dump" (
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

CREATE INDEX IF NOT EXISTS "tweet_dump_author_id_idx" ON "tweet_dump" USING btree ("author_id");

-- Update users table (handle existing user_plans enum)
-- Only run if the new columns don't exist
DO $$
BEGIN
    -- Check if we need to update the users table
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'trial_started_at') THEN
        -- First, remove the default value and convert to text to allow modification
        ALTER TABLE "users" 
            ALTER COLUMN "plan" DROP DEFAULT,
            ALTER COLUMN "plan" TYPE text;

        -- Add new columns
        ALTER TABLE "users"
            ADD COLUMN "trial_started_at" timestamp,
            ADD COLUMN "trial_ends_at" timestamp,
            ADD COLUMN "has_used_trial" boolean DEFAULT false NOT NULL,
            ADD COLUMN "billing_interval" "billing_intervals" DEFAULT 'monthly' NOT NULL,
            ADD COLUMN "concurrent_agent_limit" integer DEFAULT 0 NOT NULL;

        -- Drop the old enum type and create new one
        DROP TYPE IF EXISTS "public"."user_plans";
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
    END IF;
END $$;

-- Update agents.credentials table
DO $$
BEGIN
    -- Add last_error column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'agents' AND table_name = 'credentials' AND column_name = 'last_error') THEN
        ALTER TABLE "agents"."credentials" ADD COLUMN "last_error" jsonb;
    END IF;
    
    -- Update client column type (always safe to run)
    ALTER TABLE "agents"."credentials" ALTER COLUMN "client" TYPE "public"."agent_client" USING "client"::"public"."agent_client";
END $$;

-- Update actions table
ALTER TABLE "actions" 
    ALTER COLUMN "client" TYPE "public"."agent_client" USING "client"::"public"."agent_client";

-- Update agents.agents table
DO $$
BEGIN
    -- Update client column type (always safe to run)
    ALTER TABLE "agents"."agents" ALTER COLUMN "client" TYPE "public"."agent_client" USING "client"::"public"."agent_client";
    
    -- Add status_reason column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'agents' AND table_name = 'agents' AND column_name = 'status_reason') THEN
        ALTER TABLE "agents"."agents" ADD COLUMN "status_reason" text;
    END IF;
    
    -- Add is_draft column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'agents' AND table_name = 'agents' AND column_name = 'is_draft') THEN
        ALTER TABLE "agents"."agents" ADD COLUMN "is_draft" boolean DEFAULT false NOT NULL;
    END IF;
    
    -- Drop and recreate constraint (safe to run multiple times)
    ALTER TABLE "agents"."agents" DROP CONSTRAINT IF EXISTS "agents_credentials_id_credentials_id_fk";
    ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_credentials_id_credentials_id_fk" 
        FOREIGN KEY ("credentials_id") 
        REFERENCES "agents"."credentials" ("id") 
        ON DELETE set null ON UPDATE no action;
END $$;

-- Update characters table
DO $$
BEGIN
    -- Add previous_id column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'characters' AND column_name = 'previous_id') THEN
        ALTER TABLE "characters" ADD COLUMN "previous_id" uuid;
    END IF;
    
    -- Add feedback_applied column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'characters' AND column_name = 'feedback_applied') THEN
        ALTER TABLE "characters" ADD COLUMN "feedback_applied" text[] DEFAULT '{}' NOT NULL;
    END IF;
    
    -- Add agent_id column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'characters' AND column_name = 'agent_id') THEN
        ALTER TABLE "characters" ADD COLUMN "agent_id" uuid;
    END IF;
    
    -- Drop and recreate constraints (safe to run multiple times)
    ALTER TABLE "characters" DROP CONSTRAINT IF EXISTS "characters_previous_id_characters_id_fk";
    ALTER TABLE "characters" ADD CONSTRAINT "characters_previous_id_characters_id_fk" 
        FOREIGN KEY ("previous_id") 
        REFERENCES "public"."characters"("id") 
        ON DELETE set null ON UPDATE no action;
        
    ALTER TABLE "characters" DROP CONSTRAINT IF EXISTS "characters_agent_id_agents_id_fk";
    ALTER TABLE "characters" ADD CONSTRAINT "characters_agent_id_agents_id_fk" 
        FOREIGN KEY ("agent_id") 
        REFERENCES "agents"."agents"("id") 
        ON DELETE cascade ON UPDATE no action;
END $$;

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

-- Create image_uploads table (skip if exists)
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

DO $$
BEGIN
    -- Add constraint if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'image_uploads_agent_id_agents_id_fk') THEN
        ALTER TABLE "image_uploads" 
            ADD CONSTRAINT "image_uploads_agent_id_agents_id_fk" 
            FOREIGN KEY ("agent_id") 
            REFERENCES "agents"."agents"("id") 
            ON DELETE cascade ON UPDATE no action;
    END IF;
END $$;

-- Update onboarding table
DO $$
BEGIN
    -- Add columns only if they don't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'platform') THEN
        ALTER TABLE "onboarding" ADD COLUMN "platform" "platform" DEFAULT 'twitter' NOT NULL;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'agent_id') THEN
        ALTER TABLE "onboarding" ADD COLUMN "agent_id" uuid;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'professional_title') THEN
        ALTER TABLE "onboarding" ADD COLUMN "professional_title" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'company_or_organization') THEN
        ALTER TABLE "onboarding" ADD COLUMN "company_or_organization" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'years_of_experience') THEN
        ALTER TABLE "onboarding" ADD COLUMN "years_of_experience" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'thought_leadership_focus') THEN
        ALTER TABLE "onboarding" ADD COLUMN "thought_leadership_focus" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'professional_objectives') THEN
        ALTER TABLE "onboarding" ADD COLUMN "professional_objectives" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'content_strategy') THEN
        ALTER TABLE "onboarding" ADD COLUMN "content_strategy" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'communication_approach') THEN
        ALTER TABLE "onboarding" ADD COLUMN "communication_approach" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'professional_tone') THEN
        ALTER TABLE "onboarding" ADD COLUMN "professional_tone" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'content_types') THEN
        ALTER TABLE "onboarding" ADD COLUMN "content_types" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'comment_style') THEN
        ALTER TABLE "onboarding" ADD COLUMN "comment_style" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'storytelling_approach') THEN
        ALTER TABLE "onboarding" ADD COLUMN "storytelling_approach" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'thought_leadership_style') THEN
        ALTER TABLE "onboarding" ADD COLUMN "thought_leadership_style" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'linkedin_influencers') THEN
        ALTER TABLE "onboarding" ADD COLUMN "linkedin_influencers" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'people_to_emulate') THEN
        ALTER TABLE "onboarding" ADD COLUMN "people_to_emulate" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'competitors') THEN
        ALTER TABLE "onboarding" ADD COLUMN "competitors" text;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'onboarding' AND column_name = 'other_websites') THEN
        ALTER TABLE "onboarding" ADD COLUMN "other_websites" text;
    END IF;
    
    -- Update column default (safe to run multiple times)
    ALTER TABLE "onboarding" ALTER COLUMN "generation_step_data" SET DEFAULT '[]'::jsonb;
    
    -- Add constraint if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'onboarding_agent_id_agents_id_fk') THEN
        ALTER TABLE "onboarding" ADD CONSTRAINT "onboarding_agent_id_agents_id_fk" 
            FOREIGN KEY ("agent_id") 
            REFERENCES "agents"."agents"("id") 
            ON DELETE cascade ON UPDATE no action;
    END IF;
END $$;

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
DO $$
BEGIN
    -- Add agent_id column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'temp_post_feedback_display' AND column_name = 'agent_id') THEN
        ALTER TABLE "temp_post_feedback_display" ADD COLUMN "agent_id" uuid NOT NULL;
    END IF;
    
    -- Add constraint if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'temp_post_feedback_display_agent_id_agents_id_fk') THEN
        ALTER TABLE "temp_post_feedback_display" ADD CONSTRAINT "temp_post_feedback_display_agent_id_agents_id_fk" 
            FOREIGN KEY ("agent_id") 
            REFERENCES "agents"."agents"("id") 
            ON DELETE cascade ON UPDATE no action;
    END IF;
END $$;

-- Create support table (skip if exists)
CREATE TABLE IF NOT EXISTS "support" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid,
    "message" text,
    "status" text DEFAULT 'pending' NOT NULL,
    "support_type" "support_type" DEFAULT 'Other' NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
);

DO $$
BEGIN
    -- Add constraint if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_user_id_users_id_fk') THEN
        ALTER TABLE "support" 
            ADD CONSTRAINT "support_user_id_users_id_fk" 
            FOREIGN KEY ("user_id") 
            REFERENCES "public"."users"("id") 
            ON DELETE no action ON UPDATE no action;
    END IF;
END $$;

COMMIT;