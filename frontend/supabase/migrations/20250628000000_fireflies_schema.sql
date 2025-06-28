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