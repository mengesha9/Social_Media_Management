CREATE TABLE "characters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"adjectives" text[] NOT NULL,
	"bio" text[] NOT NULL,
	"knowledge" text[] NOT NULL,
	"lore" text[] NOT NULL,
	"general_style" text[] NOT NULL,
	"chat_style" text[] NOT NULL,
	"post_style" text[] NOT NULL,
	"topics" text[] NOT NULL,
	"post_examples" text[] NOT NULL,
	"plugins" text[] DEFAULT '{}'::text[] NOT NULL,
	"message_examples" jsonb,
	"system_prompt" text NOT NULL
);
--> statement-breakpoint
-- CREATE TABLE "auth"."users" (
-- 	"id" uuid PRIMARY KEY NOT NULL
-- );
--> statement-breakpoint
CREATE TABLE "user_onboarding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"industry" text[] NOT NULL,
	"hours" text NOT NULL,
	"social_channels" text[] NOT NULL,
	"priorities" text[] NOT NULL,
	"has_viewed_templates" boolean DEFAULT false NOT NULL,
	"has_monitored_agent" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
-- CREATE TABLE "users" (
-- 	"id" uuid PRIMARY KEY NOT NULL,
-- 	"full_name" text NOT NULL,
-- 	"email" text NOT NULL,
-- 	"created_at" timestamp DEFAULT now() NOT NULL,
-- 	"email_verified" boolean DEFAULT false NOT NULL,
-- 	"plan" text DEFAULT 'free' NOT NULL,
-- 	"stripe_subscription_id" text,
-- 	"agent_limit" integer DEFAULT 1 NOT NULL
-- );
--> statement-breakpoint
CREATE TABLE "agent_auth" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"twitter" jsonb
);
--> statement-breakpoint
CREATE TABLE "agent_background_data" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"linked_in" text,
	"website" text
);
--> statement-breakpoint
CREATE TABLE "agent_behavior_limits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"requires_post_and_reply_approval" boolean DEFAULT true NOT NULL,
	"twitter" jsonb
);
--> statement-breakpoint
CREATE TABLE "agent_data" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"clients" text[] NOT NULL,
	"model_provider" text NOT NULL,
	"voice_model" text NOT NULL,
	"character_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"character" uuid NOT NULL,
	"description" text NOT NULL,
	"type" text NOT NULL,
	"is_hot" boolean DEFAULT false NOT NULL,
	"category" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"client" text NOT NULL,
	"type" text NOT NULL,
	"status" text NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_metrics" (
time TIMESTAMPTZ NOT NULL,
  agent_id UUID NOT NULL,
  client TEXT NOT NULL,
  likes_sent_count INT NOT NULL DEFAULT 0,
  posts_sent_count INT NOT NULL DEFAULT 0,
  replies_sent_count INT NOT NULL DEFAULT 0,
  reposts_sent_count INT NOT NULL DEFAULT 0,
  likes_received_count INT NOT NULL DEFAULT 0,
  replies_received_count INT NOT NULL DEFAULT 0,
  reposts_received_count INT NOT NULL DEFAULT 0,
  FOREIGN KEY (agent_id) REFERENCES agent_data(id) ON DELETE CASCADE,
  UNIQUE (time, agent_id, client)
);
--> statement-breakpoint
CREATE TABLE "agent_runtime_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"start_time" timestamp NOT NULL,
	"end_time" timestamp,
	"status" text DEFAULT 'running' NOT NULL,
	"last_health_check" timestamp NOT NULL,
	"health_check_failures" integer DEFAULT 0 NOT NULL,
	"customer_id" text,
	"hours_logged" numeric(10, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"email" text NOT NULL,
	"subscription_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"subscription_item_id" text NOT NULL,
	"price_id" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"end_at" timestamp,
	"canceled_at" timestamp,
	"hours_used" integer DEFAULT 0 NOT NULL,
	"minutes_used" integer DEFAULT 0 NOT NULL,
	"last_usage_sync" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_onboarding" ADD CONSTRAINT "user_onboarding_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_auth" ADD CONSTRAINT "agent_auth_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_background_data" ADD CONSTRAINT "agent_background_data_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_behavior_limits" ADD CONSTRAINT "agent_behavior_limits_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_data" ADD CONSTRAINT "agent_data_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_data" ADD CONSTRAINT "agent_data_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_character_characters_id_fk" FOREIGN KEY ("character") REFERENCES "public"."characters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actions" ADD CONSTRAINT "actions_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_metrics" ADD CONSTRAINT "agent_metrics_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_runtime_sessions" ADD CONSTRAINT "agent_runtime_sessions_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;