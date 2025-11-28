CREATE TYPE "public"."candidate_status" AS ENUM('pending', 'followed', 'skipped', 'expired');--> statement-breakpoint
CREATE TYPE "public"."follow_mode" AS ENUM('disabled', 'manual_approval', 'auto');--> statement-breakpoint
CREATE TYPE "public"."follow_policy" AS ENUM('unfollow_all_after_grace', 'non_reciprocators_only', 'keep_mutual_engagers', 'retain_whitelist_only', 'never_unfollow');--> statement-breakpoint
CREATE TYPE "public"."follow_source" AS ENUM('post_engagers', 'similar_followers', 'topic_search', 'manual_upload', 'community');--> statement-breakpoint
CREATE TYPE "public"."follow_status" AS ENUM('queued', 'followed', 'unfollowed', 'failed', 'skipped');--> statement-breakpoint
CREATE TYPE "public"."review_feedback_type" AS ENUM('comment', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."review_link_status" AS ENUM('active', 'revoked', 'expired', 'completed');--> statement-breakpoint
CREATE TABLE "follow_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"target_user_id" text NOT NULL,
	"target_username" text NOT NULL,
	"target_name" text,
	"target_bio" text,
	"target_follower_count" integer,
	"target_following_count" integer,
	"status" "follow_status" DEFAULT 'queued' NOT NULL,
	"followed_at" timestamp with time zone,
	"unfollowed_at" timestamp with time zone,
	"source" "follow_source" NOT NULL,
	"discovered_from" text,
	"relevance_score" real,
	"did_follow_back" boolean DEFAULT false,
	"checked_follow_back_at" timestamp with time zone,
	"is_whitelisted" boolean DEFAULT false NOT NULL,
	"whitelisted_at" timestamp with time zone,
	"whitelisted_reason" text,
	"error_message" text,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "follow_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"target_user_id" text NOT NULL,
	"target_username" text NOT NULL,
	"target_name" text,
	"target_bio" text,
	"target_profile_image_url" text,
	"follower_count" integer,
	"following_count" integer,
	"tweet_count" integer,
	"is_verified" boolean DEFAULT false,
	"account_created_at" timestamp with time zone,
	"relevance_score" real NOT NULL,
	"activity_score" real,
	"health_score" real,
	"engagement_score" real,
	"total_score" real NOT NULL,
	"discovery_method" "follow_source" NOT NULL,
	"discovered_from" text,
	"discovery_context" text,
	"status" "candidate_status" DEFAULT 'pending' NOT NULL,
	"follow_activity_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "follow_settings" (
	"agent_id" uuid PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"mode" "follow_mode" DEFAULT 'disabled' NOT NULL,
	"daily_follow_limit" integer DEFAULT 150 NOT NULL,
	"daily_unfollow_limit" integer DEFAULT 150 NOT NULL,
	"min_delay_seconds" integer DEFAULT 30 NOT NULL,
	"max_delay_seconds" integer DEFAULT 120 NOT NULL,
	"unfollow_policy" "follow_policy" DEFAULT 'unfollow_all_after_grace' NOT NULL,
	"grace_period_days" integer DEFAULT 7 NOT NULL,
	"min_relevance_score" real DEFAULT 0.6 NOT NULL,
	"max_total_following" integer DEFAULT 2000,
	"pause_on_rate_limit" boolean DEFAULT true NOT NULL,
	"pause_on_errors" boolean DEFAULT true NOT NULL,
	"error_threshold" integer DEFAULT 3 NOT NULL,
	"is_paused" boolean DEFAULT false NOT NULL,
	"paused_reason" text,
	"paused_at" timestamp with time zone,
	"total_followed" integer DEFAULT 0 NOT NULL,
	"total_unfollowed" integer DEFAULT 0 NOT NULL,
	"last_follow_at" timestamp with time zone,
	"last_unfollow_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "follow_similar_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"platform" text DEFAULT 'twitter' NOT NULL,
	"target_account_id" text NOT NULL,
	"target_username" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agents"."incoming_replies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"platform_reply_id" text NOT NULL,
	"author_username" text NOT NULL,
	"author_id" text NOT NULL,
	"reply_content" text NOT NULL,
	"parent_platform_id" text NOT NULL,
	"parent_action_id" uuid,
	"conversation_depth" integer DEFAULT 1 NOT NULL,
	"processed" boolean DEFAULT false NOT NULL,
	"response_generated" boolean DEFAULT false NOT NULL,
	"response_action_id" uuid,
	"flagged_as_spam" boolean DEFAULT false NOT NULL,
	"flagged_as_inappropriate" boolean DEFAULT false NOT NULL,
	"moderation_score" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"processed_at" timestamp,
	CONSTRAINT "incoming_replies_platform_reply_id_unique" UNIQUE("platform_reply_id")
);
--> statement-breakpoint
CREATE TABLE "agents"."user_engagement_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"platform_user_id" text NOT NULL,
	"platform_username" text NOT NULL,
	"total_interactions" integer DEFAULT 1 NOT NULL,
	"last_interaction_at" timestamp NOT NULL,
	"first_interaction_at" timestamp NOT NULL,
	"positive_engagements" integer DEFAULT 0 NOT NULL,
	"negative_engagements" integer DEFAULT 0 NOT NULL,
	"auto_response_enabled" boolean DEFAULT true NOT NULL,
	"max_replies_per_day" integer DEFAULT 3 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "follow_activity" ADD CONSTRAINT "follow_activity_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_candidates" ADD CONSTRAINT "follow_candidates_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_candidates" ADD CONSTRAINT "follow_candidates_follow_activity_id_follow_activity_id_fk" FOREIGN KEY ("follow_activity_id") REFERENCES "public"."follow_activity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_settings" ADD CONSTRAINT "follow_settings_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_similar_accounts" ADD CONSTRAINT "follow_similar_accounts_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."incoming_replies" ADD CONSTRAINT "incoming_replies_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."incoming_replies" ADD CONSTRAINT "incoming_replies_parent_action_id_actions_id_fk" FOREIGN KEY ("parent_action_id") REFERENCES "public"."actions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."incoming_replies" ADD CONSTRAINT "incoming_replies_response_action_id_actions_id_fk" FOREIGN KEY ("response_action_id") REFERENCES "public"."actions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."user_engagement_preferences" ADD CONSTRAINT "user_engagement_preferences_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "follow_activity_agent_status_idx" ON "follow_activity" USING btree ("agent_id","status");--> statement-breakpoint
CREATE INDEX "follow_activity_target_user_idx" ON "follow_activity" USING btree ("agent_id","target_user_id");--> statement-breakpoint
CREATE INDEX "follow_activity_followed_at_idx" ON "follow_activity" USING btree ("followed_at");--> statement-breakpoint
CREATE INDEX "follow_activity_status_idx" ON "follow_activity" USING btree ("status");--> statement-breakpoint
CREATE INDEX "follow_candidates_agent_status_idx" ON "follow_candidates" USING btree ("agent_id","status");--> statement-breakpoint
CREATE INDEX "follow_candidates_score_idx" ON "follow_candidates" USING btree ("agent_id","total_score");--> statement-breakpoint
CREATE INDEX "follow_candidates_target_user_idx" ON "follow_candidates" USING btree ("agent_id","target_user_id");--> statement-breakpoint
CREATE INDEX "follow_candidates_expires_at_idx" ON "follow_candidates" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "follow_similar_accounts_agent_platform_account_idx" ON "follow_similar_accounts" USING btree ("agent_id","platform","target_account_id");