BEGIN;

-- Consolidated Migration File
-- Generated from multiple migration files dated 2025-07-24 to 2025-07-27

-- ========================================
-- STEP 1: Create custom types
-- ========================================
CREATE TYPE "public"."invitation_status" AS ENUM('pending', 'sent', 'failed');
CREATE TYPE "public"."dismissal_preference" AS ENUM('never_again', 'remind_later', 'active');

-- ========================================
-- STEP 2: Create new tables
-- ========================================

-- Slack Connect Invitations table
CREATE TABLE "slack_connect_invitations" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid NOT NULL,
    "email" text,
    "status" "invitation_status" DEFAULT 'pending' NOT NULL,
    "error_message" text,
    "metadata" jsonb,
    "dismissal_preference" "dismissal_preference" NOT NULL DEFAULT 'active',
    "created_at" timestamp DEFAULT now() NOT NULL,
    "sent_at" timestamp
);

-- Notification Preferences table
CREATE TABLE "notification_preferences" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid NOT NULL,
    "agent_id" uuid NOT NULL,
    "type" text NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    CONSTRAINT "notification_preferences_user_id_agent_id_type_unique" UNIQUE("user_id","agent_id","type")
);

-- Sent Notifications table
CREATE TABLE "sent_notifications" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid NOT NULL,
    "agent_id" uuid NOT NULL,
    "type" text NOT NULL,
    "metadata" jsonb,
    "sent_at" timestamp DEFAULT now() NOT NULL,
    CONSTRAINT "sent_notifications_user_id_agent_id_type_unique" UNIQUE("user_id","agent_id","type")
);

-- Retention Emails table
CREATE TABLE "retention_emails" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid NOT NULL,
    "email_type" text NOT NULL,
    "sent_at" timestamp DEFAULT now() NOT NULL,
    "success" boolean DEFAULT true NOT NULL,
    "error" text
);

-- Distributed Locks table
CREATE TABLE "distributed_locks" (
    "lock_key" text PRIMARY KEY,
    "acquired_at" timestamp NOT NULL DEFAULT now(),
    "expires_at" timestamp NOT NULL,
    "owner" text
);

-- Email Bounces table
CREATE TABLE "email_bounces" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid REFERENCES users(id) ON DELETE CASCADE,
    "email" text NOT NULL,
    "bounce_type" text NOT NULL, -- 'hard', 'soft', 'complaint'
    "bounce_reason" text,
    "bounced_at" timestamp NOT NULL DEFAULT now(),
    "created_at" timestamp NOT NULL DEFAULT now()
);

-- Daily Reports table
CREATE TABLE "daily_reports" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "agent_id" uuid NOT NULL,
    "report_date" timestamp NOT NULL,
    "cultural_report" text NOT NULL,
    "feed_report" text NOT NULL,
    "sentiment_report" text NOT NULL,
    "selected_tweet_ids" jsonb NOT NULL,
    "total_tweets_analyzed" integer NOT NULL,
    "generation_duration_ms" integer,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- LinkedIn Profiles table
CREATE TABLE "linkedin_profiles" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "profile_id" text NOT NULL,
    "profile_name" text NOT NULL,
    "profile_url" text NOT NULL,
    "data" jsonb,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- ========================================
-- STEP 3: Modify existing tables
-- ========================================

-- Modify brigs table (DESTRUCTIVE: drops agent_id column)
ALTER TABLE "brigs" DROP CONSTRAINT IF EXISTS "brigs_agent_id_agents_id_fk";
ALTER TABLE "brigs" ADD COLUMN "character_id" uuid NOT NULL;
ALTER TABLE "brigs" ADD CONSTRAINT "brigs_character_id_characters_id_fk" 
    FOREIGN KEY ("character_id") REFERENCES "characters" ("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "brigs" DROP COLUMN "agent_id";

-- Modify users table
ALTER TABLE "users" 
    ADD COLUMN IF NOT EXISTS "timezone" text DEFAULT 'UTC',
    ADD COLUMN IF NOT EXISTS "email_preferences" jsonb DEFAULT '{"retention": true, "marketing": true, "weekly_digest": true, "product_updates": true, "first_action": true}'::jsonb,
    ADD COLUMN IF NOT EXISTS "unsubscribe_token" uuid DEFAULT gen_random_uuid();

-- Update existing users to have unsubscribe tokens
UPDATE users SET unsubscribe_token = gen_random_uuid() WHERE unsubscribe_token IS NULL;

-- Add unique constraint for unsubscribe_token
ALTER TABLE users ADD CONSTRAINT users_unsubscribe_token_unique UNIQUE (unsubscribe_token);

-- Clear all memories
DELETE FROM "agents"."memories";

-- Modify memories table (DESTRUCTIVE: drops multiple columns)
DROP INDEX IF EXISTS "agents"."memories_context_idx";
DROP INDEX IF EXISTS "agents"."memories_importance_idx";

ALTER TABLE "agents"."memories" 
    ALTER COLUMN "content" SET DATA TYPE text,
    ADD COLUMN "action" text NOT NULL,
    ADD COLUMN "platform" text NOT NULL,
    ADD COLUMN "status" text DEFAULT 'pending' NOT NULL,
    ADD COLUMN "target_user_id" text,
    ADD COLUMN "tags" jsonb,
    ADD COLUMN "executed_at" timestamp,
    DROP COLUMN "type",
    DROP COLUMN "similarity",
    DROP COLUMN "parent_id",
    DROP COLUMN "context_id",
    DROP COLUMN "context_type",
    DROP COLUMN "user_id",
    DROP COLUMN "importance",
    DROP COLUMN "access_count",
    DROP COLUMN "last_accessed",
    DROP COLUMN "metadata",
    DROP COLUMN "updated_at";

-- Modify agent_metrics table (DESTRUCTIVE: drops agent_id and other columns)
ALTER TABLE "agent_metrics" 
    ADD COLUMN "quotes_sent_count" integer DEFAULT 0 NOT NULL,
    ADD COLUMN "credentials_id" uuid NOT NULL,
    DROP COLUMN "client",
    DROP COLUMN "following_count",
    DROP COLUMN "likes_received_count",
    DROP COLUMN "replies_received_count",
    DROP COLUMN "reposts_received_count";

-- Drop the agent_id constraint before dropping the column
ALTER TABLE "agent_metrics" DROP CONSTRAINT "agent_metrics_agent_id_agents_id_fk";
ALTER TABLE "agent_metrics" DROP COLUMN "agent_id";

-- ========================================
-- STEP 4: Add foreign key constraints
-- ========================================

ALTER TABLE "slack_connect_invitations" 
    ADD CONSTRAINT "slack_connect_invitations_user_id_users_id_fk" 
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "notification_preferences" 
    ADD CONSTRAINT "notification_preferences_user_id_users_id_fk" 
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "notification_preferences" 
    ADD CONSTRAINT "notification_preferences_agent_id_agents_id_fk" 
    FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "sent_notifications" 
    ADD CONSTRAINT "sent_notifications_user_id_users_id_fk" 
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "sent_notifications" 
    ADD CONSTRAINT "sent_notifications_agent_id_agents_id_fk" 
    FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "retention_emails" 
    ADD CONSTRAINT "retention_emails_user_id_users_id_fk" 
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "agent_metrics" 
    ADD CONSTRAINT "agent_metrics_credentials_id_credentials_id_fk" 
    FOREIGN KEY ("credentials_id") REFERENCES "agents"."credentials"("id") ON DELETE cascade ON UPDATE no action;

-- ========================================
-- STEP 5: Create indexes
-- ========================================

-- Retention emails indexes
CREATE INDEX idx_retention_emails_user_id_email_type ON retention_emails(user_id, email_type);
CREATE INDEX idx_retention_emails_sent_at ON retention_emails(sent_at);
CREATE INDEX idx_retention_emails_user_type_sent ON retention_emails(user_id, email_type, sent_at DESC);

-- Notification preferences indexes
CREATE INDEX idx_notification_preferences_user_agent_type ON notification_preferences(user_id, agent_id, type);
CREATE INDEX idx_notification_preferences_enabled ON notification_preferences(enabled) WHERE enabled = true;

-- Sent notifications index
CREATE INDEX idx_sent_notifications_user_agent_type ON sent_notifications(user_id, agent_id, type);

-- User indexes
CREATE INDEX idx_users_created_at ON users(created_at);
CREATE INDEX idx_users_plan ON users(plan) WHERE plan != 'free';
CREATE INDEX idx_users_trial_ends_at ON users(trial_ends_at) WHERE trial_ends_at IS NOT NULL;
CREATE INDEX idx_users_unsubscribe_token ON users(unsubscribe_token);

-- Agent indexes
CREATE INDEX idx_agents_user_id_status ON agents.agents(user_id, status);
CREATE INDEX idx_agents_created_at ON agents.agents(created_at);

-- Actions indexes
CREATE INDEX idx_actions_agent_id_status ON actions(agent_id, status);
CREATE INDEX idx_actions_created_at ON actions(created_at);
CREATE INDEX idx_actions_status ON actions(status) WHERE status = 'approved';

-- Distributed locks index
CREATE INDEX idx_distributed_locks_expires_at ON distributed_locks(expires_at);

-- Email bounces indexes
CREATE INDEX idx_email_bounces_user_id ON email_bounces(user_id);
CREATE INDEX idx_email_bounces_email ON email_bounces(email);

-- Daily reports indexes
CREATE INDEX idx_daily_reports_agent_date ON daily_reports(agent_id, report_date DESC);
CREATE UNIQUE INDEX idx_daily_reports_unique_daily ON daily_reports(agent_id, DATE(report_date));

-- Memories indexes
CREATE INDEX memories_action_idx ON agents.memories USING btree (action);
CREATE INDEX memories_platform_idx ON agents.memories USING btree (platform);
CREATE INDEX memories_status_idx ON agents.memories USING btree (status);

-- ========================================
-- STEP 6: Add unique constraints
-- ========================================

ALTER TABLE "agent_metrics" ADD CONSTRAINT "agent_metrics_time_credentials_id_unique" UNIQUE("time","credentials_id");

-- ========================================
-- STEP 7: Create functions
-- ========================================

CREATE OR REPLACE FUNCTION cleanup_expired_locks()
RETURNS void AS $$
BEGIN
  DELETE FROM distributed_locks WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- ========================================
-- STEP 8: Drop unused types
-- ========================================

DROP TYPE IF EXISTS invitation_type;

-- Note: To schedule the cleanup function with pg_cron (requires extension):
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- SELECT cron.schedule('cleanup-expired-locks', '0 * * * *', 'SELECT cleanup_expired_locks();');

COMMIT;