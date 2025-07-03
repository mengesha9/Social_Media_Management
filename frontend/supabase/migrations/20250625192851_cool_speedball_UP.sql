-- Create lifecycle stage enum
CREATE TYPE "public"."lifecycle_stage" AS ENUM(
  'subscriber',
  'lead',
  'marketingqualifiedlead',
  'salesqualifiedlead',
  'opportunity',
  'customer',
  'evangelist',
  'other'
);

-- Create activity type enum
CREATE TYPE "public"."activity_type" AS ENUM(
  'note',
  'call',
  'email',
  'meeting',
  'task'
);

-- Create sync status enum
CREATE TYPE "public"."sync_status" AS ENUM(
  'pending',
  'in_progress',
  'completed',
  'failed'
);

-- set the schema target to public
SET search_path TO public;

-- Create CRM companies table
CREATE TABLE IF NOT EXISTS "crm_companies" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "hubspot_id" text UNIQUE,
  "name" text NOT NULL,
  "domain" text,
  "industry" text,
  "employee_count" integer,
  "description" text,
  "website" text,
  "phone" text,
  "address" text,
  "city" text,
  "state" text,
  "country" text,
  "postal_code" text,
  "hubspot_created_at" timestamp,
  "hubspot_updated_at" timestamp,
  "last_synced_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create CRM contacts table
CREATE TABLE IF NOT EXISTS "crm_contacts" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "hubspot_id" text UNIQUE,
  "email" text NOT NULL,
  "first_name" text,
  "last_name" text,
  "phone" text,
  "job_title" text,
  "lifecycle_stage" "lifecycle_stage" DEFAULT 'lead',
  "lead_source" text,
  "company_id" uuid REFERENCES "crm_companies"("id"),
  "hubspot_score" integer,
  "first_conversion_date" timestamp,
  "close_date" timestamp,
  "deal_amount" integer,
  "website" text,
  "linkedin_url" text,
  "twitter_url" text,
  "address" text,
  "city" text,
  "state" text,
  "country" text,
  "postal_code" text,
  "custom_properties" jsonb,
  "hubspot_created_at" timestamp,
  "hubspot_updated_at" timestamp,
  "last_synced_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create CRM activities table
CREATE TABLE IF NOT EXISTS "crm_activities" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "hubspot_id" text UNIQUE,
  "contact_id" uuid NOT NULL REFERENCES "crm_contacts"("id"),
  "company_id" uuid REFERENCES "crm_companies"("id"),
  "type" "activity_type" NOT NULL,
  "subject" text,
  "body" text,
  "outcome" text,
  "scheduled_at" timestamp,
  "completed_at" timestamp,
  "due_date" timestamp,
  "duration_minutes" integer,
  "call_direction" text,
  "email_direction" text,
  "owner_user_id" text,
  "owner_email" text,
  "hubspot_created_at" timestamp,
  "hubspot_updated_at" timestamp,
  "last_synced_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create CRM sync logs table
CREATE TABLE IF NOT EXISTS "crm_sync_logs" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "sync_type" text NOT NULL,
  "status" "sync_status" NOT NULL DEFAULT 'pending',
  "contacts_processed" integer DEFAULT 0,
  "contacts_created" integer DEFAULT 0,
  "contacts_updated" integer DEFAULT 0,
  "contacts_skipped" integer DEFAULT 0,
  "companies_processed" integer DEFAULT 0,
  "companies_created" integer DEFAULT 0,
  "companies_updated" integer DEFAULT 0,
  "companies_skipped" integer DEFAULT 0,
  "activities_processed" integer DEFAULT 0,
  "activities_created" integer DEFAULT 0,
  "activities_updated" integer DEFAULT 0,
  "activities_skipped" integer DEFAULT 0,
  "error_count" integer DEFAULT 0,
  "error_details" jsonb,
  "started_at" timestamp,
  "completed_at" timestamp,
  "duration_seconds" integer,
  "last_hubspot_modified_date" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_email" ON "crm_contacts" ("email");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_hubspot_id" ON "crm_contacts" ("hubspot_id");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_lifecycle_stage" ON "crm_contacts" ("lifecycle_stage");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_lead_source" ON "crm_contacts" ("lead_source");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_company_id" ON "crm_contacts" ("company_id");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_last_synced_at" ON "crm_contacts" ("last_synced_at");

CREATE INDEX IF NOT EXISTS "idx_crm_companies_hubspot_id" ON "crm_companies" ("hubspot_id");
CREATE INDEX IF NOT EXISTS "idx_crm_companies_domain" ON "crm_companies" ("domain");
CREATE INDEX IF NOT EXISTS "idx_crm_companies_last_synced_at" ON "crm_companies" ("last_synced_at");

CREATE INDEX IF NOT EXISTS "idx_crm_activities_contact_id" ON "crm_activities" ("contact_id");
CREATE INDEX IF NOT EXISTS "idx_crm_activities_company_id" ON "crm_activities" ("company_id");
CREATE INDEX IF NOT EXISTS "idx_crm_activities_hubspot_id" ON "crm_activities" ("hubspot_id");
CREATE INDEX IF NOT EXISTS "idx_crm_activities_type" ON "crm_activities" ("type");
CREATE INDEX IF NOT EXISTS "idx_crm_activities_due_date" ON "crm_activities" ("due_date");

CREATE INDEX IF NOT EXISTS "idx_crm_sync_logs_status" ON "crm_sync_logs" ("status");
CREATE INDEX IF NOT EXISTS "idx_crm_sync_logs_created_at" ON "crm_sync_logs" ("created_at");
CREATE INDEX IF NOT EXISTS "idx_crm_sync_logs_completed_at" ON "crm_sync_logs" ("completed_at");

-- Enable RLS on CRM tables
ALTER TABLE "crm_companies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_activities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_sync_logs" ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (basic read-only for authenticated users)
-- You may want to adjust these based on your specific access requirements

CREATE POLICY "crm_companies_read" ON "crm_companies"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "crm_contacts_read" ON "crm_contacts"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "crm_activities_read" ON "crm_activities"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "crm_sync_logs_read" ON "crm_sync_logs"
FOR SELECT TO authenticated
USING (true);

-- Create policies for service role (for backend operations)
CREATE POLICY "crm_companies_service_all" ON "crm_companies"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "crm_contacts_service_all" ON "crm_contacts"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "crm_activities_service_all" ON "crm_activities"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "crm_sync_logs_service_all" ON "crm_sync_logs"
FOR ALL TO service_role
USING (true)
WITH CHECK (true); 

CREATE TABLE IF NOT EXISTS "notified_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" text NOT NULL,
	"notified_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "notified_tasks_task_id_unique" UNIQUE("task_id")
);

-- Fireflies Admin Dashboard Analytics Tables

-- 1. users - Stores basic Fireflies user metadata
CREATE TABLE "fireflies_users" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" text UNIQUE NOT NULL,
    "email" text,
    "name" text,
    "is_admin" boolean DEFAULT false NOT NULL,
    "num_transcripts" integer DEFAULT 0 NOT NULL,
    "minutes_consumed" integer DEFAULT 0 NOT NULL,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL
);

-- 2. user_conversations_daily - Per-user, per-day breakdown of speaking behavior
CREATE TABLE "user_conversations_daily" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" text NOT NULL,
    "date" date NOT NULL,
    "talk_listen_ratio" float,
    "talk_listen_pct" float,
    "user_filler_words" integer DEFAULT 0,
    "user_filler_words_diff_pct" float,
    "user_words_per_minute" float,
    "user_questions" integer DEFAULT 0,
    "user_questions_diff_pct" float,
    "user_monologues_count" integer DEFAULT 0,
    "user_longest_monologue_sec" float,
    "total_speak_duration" float,
    "total_silence_duration" float,
    "transcript_url" text,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT "user_conversations_daily_user_date_unique" UNIQUE("user_id", "date")
);

-- 3. team_analytics_daily - Aggregated team metrics, one row per day
CREATE TABLE "team_analytics_daily" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "date" date UNIQUE NOT NULL,
    "average_sentiment_positive" float,
    "average_sentiment_neutral" float,
    "average_sentiment_negative" float,
    "average_filler_words" float,
    "average_questions" float,
    "average_talk_listen_ratio" float,
    "average_words_per_minute" float,
    "longest_monologue_duration_sec" float,
    "total_meetings_count" integer DEFAULT 0 NOT NULL,
    "total_meeting_notes_count" integer DEFAULT 0 NOT NULL,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL
);

-- 4. meetings - Meeting-level info, used for drill-downs and detailed views
CREATE TABLE "meetings" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" text NOT NULL,
    "meeting_id" text UNIQUE NOT NULL,
    "transcript_id" text,
    "meeting_title" text,
    "meeting_link" text,
    "transcript_url" text,
    "duration" float,
    "date" date NOT NULL,
    "participant_emails" text[] DEFAULT '{}'::text[] NOT NULL,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL
);

-- Add foreign key constraints
ALTER TABLE "user_conversations_daily" 
    ADD CONSTRAINT "user_conversations_daily_user_id_fkey" 
    FOREIGN KEY ("user_id") REFERENCES "fireflies_users"("user_id") ON DELETE CASCADE;

ALTER TABLE "meetings" 
    ADD CONSTRAINT "meetings_user_id_fkey" 
    FOREIGN KEY ("user_id") REFERENCES "fireflies_users"("user_id") ON DELETE CASCADE;

-- Create indexes for better query performance
CREATE INDEX "idx_fireflies_users_user_id" ON "fireflies_users"("user_id");
CREATE INDEX "idx_fireflies_users_email" ON "fireflies_users"("email");
CREATE INDEX "idx_fireflies_users_is_admin" ON "fireflies_users"("is_admin");

CREATE INDEX "idx_user_conversations_daily_user_id" ON "user_conversations_daily"("user_id");
CREATE INDEX "idx_user_conversations_daily_date" ON "user_conversations_daily"("date");
CREATE INDEX "idx_user_conversations_daily_user_date" ON "user_conversations_daily"("user_id", "date");

CREATE INDEX "idx_team_analytics_daily_date" ON "team_analytics_daily"("date");

CREATE INDEX "idx_meetings_user_id" ON "meetings"("user_id");
CREATE INDEX "idx_meetings_date" ON "meetings"("date");
CREATE INDEX "idx_meetings_meeting_id" ON "meetings"("meeting_id");
CREATE INDEX "idx_meetings_transcript_id" ON "meetings"("transcript_id");

-- Add updated_at trigger function for automatic timestamp updates
CREATE OR REPLACE FUNCTION update_fireflies_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at columns
CREATE TRIGGER update_fireflies_users_updated_at 
    BEFORE UPDATE ON "fireflies_users" 
    FOR EACH ROW EXECUTE PROCEDURE update_fireflies_updated_at_column();

CREATE TRIGGER update_user_conversations_daily_updated_at 
    BEFORE UPDATE ON "user_conversations_daily" 
    FOR EACH ROW EXECUTE PROCEDURE update_fireflies_updated_at_column();

CREATE TRIGGER update_team_analytics_daily_updated_at 
    BEFORE UPDATE ON "team_analytics_daily" 
    FOR EACH ROW EXECUTE PROCEDURE update_fireflies_updated_at_column();

CREATE TRIGGER update_meetings_updated_at 
    BEFORE UPDATE ON "meetings" 
    FOR EACH ROW EXECUTE PROCEDURE update_fireflies_updated_at_column();

-- Add comments for documentation
COMMENT ON TABLE "fireflies_users" IS 'Stores basic Fireflies user metadata';
COMMENT ON TABLE "user_conversations_daily" IS 'Per-user, per-day breakdown of speaking behavior from Fireflies analytics';
COMMENT ON TABLE "team_analytics_daily" IS 'Aggregated team metrics, one row per day';
COMMENT ON TABLE "meetings" IS 'Meeting-level info, used for drill-downs and detailed views';

-- Add column comments for key fields
COMMENT ON COLUMN "fireflies_users"."user_id" IS 'Fireflies user ID (external reference)';
COMMENT ON COLUMN "user_conversations_daily"."talk_listen_ratio" IS 'Ratio of talking time to listening time';
COMMENT ON COLUMN "user_conversations_daily"."talk_listen_pct" IS 'Percentage of time spent talking vs listening';
COMMENT ON COLUMN "user_conversations_daily"."user_filler_words_diff_pct" IS 'Percentage change in filler words compared to previous period';
COMMENT ON COLUMN "user_conversations_daily"."user_questions_diff_pct" IS 'Percentage change in questions asked compared to previous period';
COMMENT ON COLUMN "team_analytics_daily"."average_sentiment_positive" IS 'Team average positive sentiment score';
COMMENT ON COLUMN "team_analytics_daily"."average_sentiment_neutral" IS 'Team average neutral sentiment score';
COMMENT ON COLUMN "team_analytics_daily"."average_sentiment_negative" IS 'Team average negative sentiment score';
COMMENT ON COLUMN "meetings"."participant_emails" IS 'Array of participant email addresses';

-- Row Level Security (RLS) Policies for Fireflies Admin Dashboard

-- Enable RLS on all tables
ALTER TABLE "fireflies_users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_conversations_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_analytics_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "meetings" ENABLE ROW LEVEL SECURITY;

-- Policies for fireflies_users table
-- Admin users can see all users, regular users can only see themselves
CREATE POLICY "Admin can view all fireflies users" ON "fireflies_users"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can view their own fireflies profile" ON "fireflies_users"
    FOR SELECT 
    USING (user_id = auth.jwt() ->> 'sub');

CREATE POLICY "Admin can insert fireflies users" ON "fireflies_users"
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Admin can update fireflies users" ON "fireflies_users"
    FOR UPDATE 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can update their own fireflies profile" ON "fireflies_users"
    FOR UPDATE 
    USING (user_id = auth.jwt() ->> 'sub')
    WITH CHECK (user_id = auth.jwt() ->> 'sub');

-- Policies for user_conversations_daily table
-- Admin users can see all data, regular users can only see their own data
CREATE POLICY "Admin can view all user conversations" ON "user_conversations_daily"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can view their own conversation data" ON "user_conversations_daily"
    FOR SELECT 
    USING (user_id = auth.jwt() ->> 'sub');

CREATE POLICY "Admin can insert user conversation data" ON "user_conversations_daily"
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Admin can update user conversation data" ON "user_conversations_daily"
    FOR UPDATE 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

-- Policies for team_analytics_daily table
-- Admin users can see all data, regular users can see team aggregated data (no personal info exposed)
CREATE POLICY "Admin can view all team analytics" ON "team_analytics_daily"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can view team analytics" ON "team_analytics_daily"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Admin can insert team analytics" ON "team_analytics_daily"
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Admin can update team analytics" ON "team_analytics_daily"
    FOR UPDATE 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

-- Policies for meetings table
-- Admin users can see all meetings, regular users can only see their own meetings
CREATE POLICY "Admin can view all meetings" ON "meetings"
    FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Users can view their own meetings" ON "meetings"
    FOR SELECT 
    USING (user_id = auth.jwt() ->> 'sub');

CREATE POLICY "Admin can insert meetings" ON "meetings"
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

CREATE POLICY "Admin can update meetings" ON "meetings"
    FOR UPDATE 
    USING (
        EXISTS (
            SELECT 1 FROM "fireflies_users" fu 
            WHERE fu.user_id = auth.jwt() ->> 'sub' 
            AND fu.is_admin = true
        )
    );

-- Additional security: Create a function to check if user is admin
CREATE OR REPLACE FUNCTION is_fireflies_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM "fireflies_users" 
        WHERE user_id = auth.jwt() ->> 'sub' 
        AND is_admin = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "fireflies_users" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "user_conversations_daily" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "team_analytics_daily" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "meetings" TO authenticated;

-- Additional indexes for RLS performance
CREATE INDEX "idx_fireflies_users_user_id_admin" ON "fireflies_users"("user_id", "is_admin");

-- Comments for RLS policies
COMMENT ON POLICY "Admin can view all fireflies users" ON "fireflies_users" IS 'Admin users can view all fireflies user profiles';
COMMENT ON POLICY "Users can view their own fireflies profile" ON "fireflies_users" IS 'Regular users can only view their own profile';
COMMENT ON POLICY "Admin can view all user conversations" ON "user_conversations_daily" IS 'Admin users can view all user conversation analytics';
COMMENT ON POLICY "Users can view their own conversation data" ON "user_conversations_daily" IS 'Users can only view their own conversation analytics';
COMMENT ON POLICY "Users can view team analytics" ON "team_analytics_daily" IS 'All authenticated users can view aggregated team analytics';
COMMENT ON POLICY "Admin can view all meetings" ON "meetings" IS 'Admin users can view all meeting records';
COMMENT ON POLICY "Users can view their own meetings" ON "meetings" IS 'Users can only view their own meeting records';

-- Make user_id nullable in meetings table to allow external participants
-- and drop the foreign key constraint that's causing the sync failures

-- First, drop the foreign key constraint
ALTER TABLE meetings DROP CONSTRAINT IF EXISTS meetings_user_id_fkey;

-- Make user_id column nullable
ALTER TABLE meetings ALTER COLUMN user_id DROP NOT NULL;

-- Add a comment explaining why user_id can be null
COMMENT ON COLUMN meetings.user_id IS 'User ID can be null for external participants not in our fireflies_users table'; 

-- Fireflies Analytics Schema Migration
-- This migration creates the tables for Fireflies analytics data

-- Fireflies Users - Stores basic Fireflies user metadata
CREATE TABLE IF NOT EXISTS "fireflies_users" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" text UNIQUE NOT NULL, -- Fireflies user ID (external reference)
    "email" text,
    "name" text,
    "is_admin" boolean NOT NULL DEFAULT false,
    "num_transcripts" integer NOT NULL DEFAULT 0,
    "minutes_consumed" integer NOT NULL DEFAULT 0,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

-- User Conversations Daily - Per-user, per-day breakdown of speaking behavior
CREATE TABLE IF NOT EXISTS "user_conversations_daily" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" text NOT NULL,
    "date" date NOT NULL,
    "talk_listen_ratio" double precision,
    "talk_listen_pct" double precision,
    "user_filler_words" integer DEFAULT 0,
    "user_filler_words_diff_pct" double precision,
    "user_words_per_minute" double precision,
    "user_questions" integer DEFAULT 0,
    "user_questions_diff_pct" double precision,
    "user_monologues_count" integer DEFAULT 0,
    "user_longest_monologue_sec" double precision,
    "total_speak_duration" double precision,
    "total_silence_duration" double precision,
    "transcript_url" text,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT "user_conversations_daily_user_date_unique" UNIQUE("user_id", "date")
);

-- Team Analytics Daily - Aggregated team metrics, one row per day
CREATE TABLE IF NOT EXISTS "team_analytics_daily" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "date" date UNIQUE NOT NULL,
    "average_sentiment_positive" double precision,
    "average_sentiment_neutral" double precision,
    "average_sentiment_negative" double precision,
    "average_filler_words" double precision,
    "average_questions" double precision,
    "average_talk_listen_ratio" double precision,
    "average_words_per_minute" double precision,
    "longest_monologue_duration_sec" double precision,
    "total_meetings_count" integer NOT NULL DEFAULT 0,
    "total_meeting_notes_count" integer NOT NULL DEFAULT 0,
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

-- Meetings - Meeting-level info, used for drill-downs and detailed views
CREATE TABLE IF NOT EXISTS "meetings" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" text, -- Allow null for external participants
    "meeting_id" text UNIQUE NOT NULL,
    "transcript_id" text,
    "meeting_title" text,
    "meeting_link" text,
    "transcript_url" text,
    "duration" double precision,
    "date" date NOT NULL,
    "participant_emails" text[] NOT NULL DEFAULT '{}',
    "created_at" timestamp with time zone NOT NULL DEFAULT now(),
    "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS "idx_fireflies_users_user_id" ON "fireflies_users" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_fireflies_users_email" ON "fireflies_users" ("email");
CREATE INDEX IF NOT EXISTS "idx_fireflies_users_created_at" ON "fireflies_users" ("created_at");

CREATE INDEX IF NOT EXISTS "idx_user_conversations_daily_user_id" ON "user_conversations_daily" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_user_conversations_daily_date" ON "user_conversations_daily" ("date");
CREATE INDEX IF NOT EXISTS "idx_user_conversations_daily_user_date" ON "user_conversations_daily" ("user_id", "date");

CREATE INDEX IF NOT EXISTS "idx_team_analytics_daily_date" ON "team_analytics_daily" ("date");

CREATE INDEX IF NOT EXISTS "idx_meetings_user_id" ON "meetings" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_meetings_meeting_id" ON "meetings" ("meeting_id");
CREATE INDEX IF NOT EXISTS "idx_meetings_date" ON "meetings" ("date");
CREATE INDEX IF NOT EXISTS "idx_meetings_user_date" ON "meetings" ("user_id", "date");

-- Enable RLS on Fireflies tables
ALTER TABLE "fireflies_users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_conversations_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_analytics_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "meetings" ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (basic read-only for authenticated users)
CREATE POLICY "fireflies_users_read" ON "fireflies_users"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "user_conversations_daily_read" ON "user_conversations_daily"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "team_analytics_daily_read" ON "team_analytics_daily"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "meetings_read" ON "meetings"
FOR SELECT TO authenticated
USING (true);

-- Create policies for service role (for backend operations)
CREATE POLICY "fireflies_users_service_all" ON "fireflies_users"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "user_conversations_daily_service_all" ON "user_conversations_daily"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "team_analytics_daily_service_all" ON "team_analytics_daily"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "meetings_service_all" ON "meetings"
FOR ALL TO service_role
USING (true)
WITH CHECK (true); 

-- Fix lifecycle stage enum to match the TypeScript schema and HubSpot mapping
-- First, alter existing contacts to use valid values
UPDATE crm_contacts 
SET lifecycle_stage = CASE 
  WHEN lifecycle_stage = 'subscriber' THEN 'lead'
  WHEN lifecycle_stage = 'marketingqualifiedlead' THEN 'lead' 
  WHEN lifecycle_stage = 'salesqualifiedlead' THEN 'lead'
  WHEN lifecycle_stage = 'opportunity' THEN 'lead'
  WHEN lifecycle_stage = 'evangelist' THEN 'customer'
  ELSE lifecycle_stage
END
WHERE lifecycle_stage IN ('subscriber', 'marketingqualifiedlead', 'salesqualifiedlead', 'opportunity', 'evangelist');

-- Drop and recreate the enum with the correct values
ALTER TYPE "public"."lifecycle_stage" RENAME TO "lifecycle_stage_old";

CREATE TYPE "public"."lifecycle_stage" AS ENUM(
  'lead',
  'customer', 
  'other',
  'future',
  'demo',
  'networking',
  'internal',
  'hiring',
  'quickchat',
  'discover',
  'catchall'
);

-- Remove the default constraint temporarily
ALTER TABLE crm_contacts ALTER COLUMN lifecycle_stage DROP DEFAULT;

-- Update the table to use the new enum
ALTER TABLE crm_contacts 
ALTER COLUMN lifecycle_stage TYPE "public"."lifecycle_stage" 
USING lifecycle_stage::text::"public"."lifecycle_stage";

-- Add the default back
ALTER TABLE crm_contacts ALTER COLUMN lifecycle_stage SET DEFAULT 'lead';

-- Drop the old enum
DROP TYPE "public"."lifecycle_stage_old"; 

-- Create contact lifecycle history table to track stage changes over time
CREATE TABLE IF NOT EXISTS "crm_contact_lifecycle_history" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "contact_id" uuid NOT NULL REFERENCES "crm_contacts"("id") ON DELETE CASCADE,
  "previous_stage" "lifecycle_stage",
  "new_stage" "lifecycle_stage" NOT NULL,
  "changed_at" timestamp NOT NULL DEFAULT now(),
  "sync_log_id" uuid REFERENCES "crm_sync_logs"("id"),
  "source" text DEFAULT 'hubspot_sync', -- 'hubspot_sync', 'manual', 'webhook', etc.
  "notes" text,
  "created_at" timestamp NOT NULL DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS "idx_lifecycle_history_contact_id" ON "crm_contact_lifecycle_history" ("contact_id");
CREATE INDEX IF NOT EXISTS "idx_lifecycle_history_changed_at" ON "crm_contact_lifecycle_history" ("changed_at");
CREATE INDEX IF NOT EXISTS "idx_lifecycle_history_new_stage" ON "crm_contact_lifecycle_history" ("new_stage");
CREATE INDEX IF NOT EXISTS "idx_lifecycle_history_contact_stage" ON "crm_contact_lifecycle_history" ("contact_id", "changed_at");

-- Create a function to automatically track lifecycle changes
CREATE OR REPLACE FUNCTION track_lifecycle_stage_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Only insert if the lifecycle_stage actually changed
  IF OLD.lifecycle_stage IS DISTINCT FROM NEW.lifecycle_stage THEN
    INSERT INTO crm_contact_lifecycle_history (
      contact_id,
      previous_stage,
      new_stage,
      changed_at,
      source,
      notes
    ) VALUES (
      NEW.id,
      OLD.lifecycle_stage,
      NEW.lifecycle_stage,
      NEW.updated_at,
      'hubspot_sync',
      'Stage changed from ' || COALESCE(OLD.lifecycle_stage::text, 'null') || ' to ' || NEW.lifecycle_stage::text
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically track changes
DROP TRIGGER IF EXISTS trigger_track_lifecycle_changes ON crm_contacts;
CREATE TRIGGER trigger_track_lifecycle_changes
  AFTER UPDATE ON crm_contacts
  FOR EACH ROW
  EXECUTE FUNCTION track_lifecycle_stage_change();

-- Populate initial history for existing contacts (one-time operation)
INSERT INTO crm_contact_lifecycle_history (
  contact_id,
  previous_stage,
  new_stage,
  changed_at,
  source,
  notes
)
SELECT 
  id,
  NULL as previous_stage,
  lifecycle_stage,
  created_at,
  'initial_import',
  'Initial lifecycle stage on contact creation'
FROM crm_contacts
WHERE lifecycle_stage IS NOT NULL
ON CONFLICT DO NOTHING; 

-- Create booking_status enum for Cal.com bookings (only if it doesn't exist)
DO $$ BEGIN
    CREATE TYPE "public"."booking_status" AS ENUM('created', 'confirmed', 'canceled', 'rejected', 'rescheduled', 'completed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create cal_bookings table
CREATE TABLE IF NOT EXISTS "cal_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cal_booking_id" text NOT NULL,
	"cal_event_type_id" text,
	"cal_user_id" text,
	"contact_id" uuid,
	"contact_email" text NOT NULL,
	"hubspot_contact_id" text,
	"title" text NOT NULL,
	"description" text,
	"status" "booking_status" DEFAULT 'created' NOT NULL,
	"start_time" timestamp NOT NULL,
	"end_time" timestamp NOT NULL,
	"duration" text,
	"time_zone" text,
	"attendee_name" text,
	"attendee_email" text NOT NULL,
	"attendee_phone" text,
	"attendee_time_zone" text,
	"location" text,
	"meeting_url" text,
	"cal_metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"canceled_at" timestamp,
	"rescheduled_at" timestamp,
	"completed_at" timestamp,
	CONSTRAINT "cal_bookings_cal_booking_id_unique" UNIQUE("cal_booking_id")
);

-- Create cal_webhook_logs table
CREATE TABLE IF NOT EXISTS "cal_webhook_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"webhook_id" text,
	"event_type" text NOT NULL,
	"booking_id" text,
	"payload" jsonb NOT NULL,
	"processed_successfully" text DEFAULT 'pending',
	"error_message" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);

-- Add foreign key constraint for cal_bookings to crm_contacts (only if it doesn't exist)
DO $$ BEGIN
 ALTER TABLE "cal_bookings" ADD CONSTRAINT "cal_bookings_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- Create indexes for better performance (only if they don't exist)
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_contact_id" ON "cal_bookings" ("contact_id");
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_hubspot_contact_id" ON "cal_bookings" ("hubspot_contact_id");
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_status" ON "cal_bookings" ("status");
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_start_time" ON "cal_bookings" ("start_time");
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_attendee_email" ON "cal_bookings" ("attendee_email");
CREATE INDEX IF NOT EXISTS "idx_cal_webhook_logs_event_type" ON "cal_webhook_logs" ("event_type");
CREATE INDEX IF NOT EXISTS "idx_cal_webhook_logs_booking_id" ON "cal_webhook_logs" ("booking_id"); 
