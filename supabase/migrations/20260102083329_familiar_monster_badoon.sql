CREATE TYPE "public"."action_status" AS ENUM('rejected', 'pending', 'scheduled', 'approved', 'failed', 'flagged');--> statement-breakpoint
CREATE TYPE "public"."linkedin_scrape_job_status" AS ENUM('running', 'completed', 'failed', 'rate_limited');--> statement-breakpoint
CREATE TYPE "public"."linkedin_scrape_log_level" AS ENUM('info', 'warn', 'error');--> statement-breakpoint
CREATE TABLE "linkedin_keyword_searches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"keywords" text NOT NULL,
	"search_url" text NOT NULL,
	"sort_by" text DEFAULT 'recent' NOT NULL,
	"polling_interval_minutes" integer NOT NULL,
	"max_results_per_scrape" integer NOT NULL,
	"next_scheduled_at" timestamp NOT NULL,
	"last_scraped_at" timestamp,
	"is_active" boolean DEFAULT true NOT NULL,
	"total_posts_scraped" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "linkedin_post_pool_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	"usage_type" text NOT NULL,
	CONSTRAINT "linkedin_post_pool_usage_unique" UNIQUE("post_id","agent_id")
);
--> statement-breakpoint
CREATE TABLE "linkedin_scrape_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"keyword_search_id" uuid NOT NULL,
	"status" "linkedin_scrape_job_status" DEFAULT 'running' NOT NULL,
	"posts_scraped" integer DEFAULT 0 NOT NULL,
	"posts_inserted" integer DEFAULT 0 NOT NULL,
	"error_message" text,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp,
	"account_label" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "linkedin_scrape_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"level" "linkedin_scrape_log_level" NOT NULL,
	"message" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- review_feedback, review_link_actions, and review_links tables already exist from migration 20251110120000_client_review_links.sql
-- Skipping table creation as they were created with IF NOT EXISTS
--> statement-breakpoint
CREATE TABLE "agents"."dm_lists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"name" text NOT NULL,
	"messaging_focus" text,
	"auto_discover_targets" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agents"."dm_targets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"list_id" uuid NOT NULL,
	"handle" text NOT NULL,
	"name" text,
	"profile_url" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"recent_post_context" jsonb,
	"user_id" text,
	"sent_at" timestamp,
	"error_message" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "dm_targets_list_handle_unique" UNIQUE("list_id","handle")
);
--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" text NOT NULL,
	"event_type" text NOT NULL,
	"processed_at" timestamp DEFAULT now() NOT NULL,
	"status" text DEFAULT 'processed' NOT NULL,
	"error" text,
	CONSTRAINT "webhook_events_event_id_unique" UNIQUE("event_id")
);
--> statement-breakpoint
ALTER TABLE "flowglad_checkouts" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tone_analytics" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tone_presets" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "flowglad_checkouts" CASCADE;--> statement-breakpoint
DROP TABLE "tone_analytics" CASCADE;--> statement-breakpoint
DROP TABLE "tone_presets" CASCADE;--> statement-breakpoint
DROP INDEX IF EXISTS "linkedin_post_posted_at_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "linkedin_post_posted_author_idx";--> statement-breakpoint
-- Drop indexes that depend on the status column before changing its type
DROP INDEX IF EXISTS idx_actions_agent_id_status;--> statement-breakpoint
DROP INDEX IF EXISTS idx_actions_status;--> statement-breakpoint
ALTER TABLE "actions" ALTER COLUMN "status" SET DATA TYPE "public"."action_status" USING "status"::text::"public"."action_status";--> statement-breakpoint
-- Recreate indexes with the new type
CREATE INDEX idx_actions_agent_id_status ON actions(agent_id, status);--> statement-breakpoint
CREATE INDEX idx_actions_status ON actions(status) WHERE status = 'approved';--> statement-breakpoint
ALTER TABLE "linkedin_post_dump" ADD COLUMN "source_type" text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "linkedin_post_dump" ADD COLUMN "source_job_id" uuid;--> statement-breakpoint
ALTER TABLE "linkedin_keyword_searches" ADD CONSTRAINT "linkedin_keyword_searches_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linkedin_post_pool_usage" ADD CONSTRAINT "linkedin_post_pool_usage_post_id_linkedin_post_dump_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."linkedin_post_dump"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linkedin_post_pool_usage" ADD CONSTRAINT "linkedin_post_pool_usage_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linkedin_scrape_jobs" ADD CONSTRAINT "linkedin_scrape_jobs_keyword_search_id_linkedin_keyword_searches_id_fk" FOREIGN KEY ("keyword_search_id") REFERENCES "public"."linkedin_keyword_searches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linkedin_scrape_logs" ADD CONSTRAINT "linkedin_scrape_logs_job_id_linkedin_scrape_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."linkedin_scrape_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Foreign keys for review tables already exist from migration 20251110120000_client_review_links.sql
-- Skipping duplicate constraint creation
ALTER TABLE "agents"."dm_lists" ADD CONSTRAINT "dm_lists_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."dm_targets" ADD CONSTRAINT "dm_targets_list_id_dm_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "agents"."dm_lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "linkedin_keyword_searches_user_id_idx" ON "linkedin_keyword_searches" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "linkedin_keyword_searches_next_scheduled_at_idx" ON "linkedin_keyword_searches" USING btree ("next_scheduled_at");--> statement-breakpoint
CREATE INDEX "linkedin_keyword_searches_is_active_idx" ON "linkedin_keyword_searches" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "linkedin_post_pool_usage_agent_idx" ON "linkedin_post_pool_usage" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "linkedin_post_pool_usage_post_idx" ON "linkedin_post_pool_usage" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "linkedin_scrape_jobs_keyword_search_id_idx" ON "linkedin_scrape_jobs" USING btree ("keyword_search_id");--> statement-breakpoint
CREATE INDEX "linkedin_scrape_jobs_status_idx" ON "linkedin_scrape_jobs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "linkedin_scrape_jobs_started_at_idx" ON "linkedin_scrape_jobs" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "linkedin_scrape_logs_job_id_idx" ON "linkedin_scrape_logs" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "linkedin_scrape_logs_created_at_idx" ON "linkedin_scrape_logs" USING btree ("created_at");--> statement-breakpoint
-- Indexes for review tables already exist from migration 20251110120000_client_review_links.sql
-- Skipping duplicate index creation
CREATE INDEX "dm_lists_agent_id_idx" ON "agents"."dm_lists" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "dm_targets_list_id_idx" ON "agents"."dm_targets" USING btree ("list_id");--> statement-breakpoint
CREATE INDEX "dm_targets_handle_idx" ON "agents"."dm_targets" USING btree ("handle");--> statement-breakpoint
CREATE INDEX "dm_targets_status_idx" ON "agents"."dm_targets" USING btree ("status");--> statement-breakpoint
CREATE INDEX "webhook_events_event_id_idx" ON "webhook_events" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "webhook_events_processed_at_idx" ON "webhook_events" USING btree ("processed_at");--> statement-breakpoint
ALTER TABLE "linkedin_post_dump" ADD CONSTRAINT "linkedin_post_dump_source_job_id_linkedin_scrape_jobs_id_fk" FOREIGN KEY ("source_job_id") REFERENCES "public"."linkedin_scrape_jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "linkedin_post_dump_source_job_id_idx" ON "linkedin_post_dump" USING btree ("source_job_id");--> statement-breakpoint
CREATE INDEX "linkedin_post_dump_source_type_idx" ON "linkedin_post_dump" USING btree ("source_type");--> statement-breakpoint
ALTER TABLE "linkedin_author_dump" DROP COLUMN "avatar";--> statement-breakpoint
DROP TYPE IF EXISTS "public"."status";

BEGIN;

-- Update the agent-create-files bucket to support video files
UPDATE storage.buckets
SET 
  file_size_limit = 262144000, -- 250MB
  allowed_mime_types = ARRAY[
    -- Documents
    'application/pdf',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    -- Images
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    -- Videos (NEW)
    'video/mp4',
    'video/quicktime',        -- MOV
    'video/x-quicktime',     -- Alternative MOV MIME type
    'video/webm',
    'video/x-msvideo',       -- AVI
    'video/avi',             -- Alternative AVI MIME type
    'video/mpeg',
    'video/3gpp'
  ]::text[]
WHERE id = 'agent-create-files';

COMMIT;

-- Grant permissions on the agents schema (required for private schemas)
GRANT USAGE ON SCHEMA agents TO authenticated; 
-- Add agents table to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE agents.agents; 
-- Set replica identity to FULL (sends all columns on UPDATE)
ALTER TABLE agents.agents REPLICA IDENTITY FULL; 
-- Grant SELECT permission for realtime
GRANT SELECT ON agents.agents TO authenticated; 
-- Add agent_user_logs table to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE agents.agent_user_logs; 
-- Set replica identity to FULL for agent_user_logs
ALTER TABLE agents.agent_user_logs REPLICA IDENTITY FULL; 
-- Grant SELECT permission for realtime
GRANT SELECT ON agents.agent_user_logs TO authenticated; 