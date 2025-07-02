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
