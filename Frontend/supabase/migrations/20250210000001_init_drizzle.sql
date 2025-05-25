CREATE TYPE "public"."block_type" AS ENUM(
	'heading',
	'card',
	'block',
	'content',
	'grid',
	'positive-message',
	'info-message'
);

--> statement-breakpoint
CREATE TYPE "public"."content_block_type" AS ENUM('text', 'list', 'image', 'video', 'FAQ', 'icon');

--> statement-breakpoint
CREATE TYPE "public"."content_type" AS ENUM(
	'header-1',
	'header-2',
	'header-3',
	'header-4',
	'paragraph',
	'subtitle',
	'list',
	'image',
	'video',
	'icon',
	'FAQ'
);

--> statement-breakpoint
CREATE TYPE "public"."status" AS ENUM('rejected', 'pending', 'approved', 'scheduled');

--> statement-breakpoint
CREATE TYPE "public"."action_type" AS ENUM('post', 'reply', 'like', 'repost');

--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('paid', 'failed');

--> statement-breakpoint
CREATE TYPE "public"."subscription_status" AS ENUM('active', 'canceled');

--> statement-breakpoint
CREATE TYPE "public"."user_plans" AS ENUM('free', 'hourly', 'monthly');

--> statement-breakpoint
CREATE TYPE "public"."agent_clients" AS ENUM('twitter');

--> statement-breakpoint
CREATE TYPE "public"."agent_model_providers" AS ENUM('openai', 'anthropic');

--> statement-breakpoint
CREATE TABLE "characters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"adjectives" text [] NOT NULL,
	"bio" text [] NOT NULL,
	"knowledge" text [] NOT NULL,
	"lore" text [] NOT NULL,
	"general_style" text [] NOT NULL,
	"chat_style" text [] NOT NULL,
	"post_style" text [] NOT NULL,
	"topics" text [] NOT NULL,
	"post_examples" text [] NOT NULL,
	"plugins" text [] DEFAULT '{}' :: text [] NOT NULL,
	"message_examples" jsonb [] DEFAULT '{}' :: jsonb [] NOT NULL,
	"system_prompt" text NOT NULL
);

CREATE TABLE "onboarding_process" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"agent_id" uuid,
	"business_goals_id" uuid,
	"weekOneCompleted" boolean DEFAULT false NOT NULL,
	"is_registered" boolean DEFAULT false NOT NULL,
	"display_business_interest" boolean DEFAULT false NOT NULL,
	"step" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "business_goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_type" text NOT NULL,
	"business_name" text NOT NULL,
	"business_website" text,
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
	"inspiration_websites" text [] NOT NULL,
	"inspiration_accounts" text [] NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "business_metrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"referral_source" TEXT,
	"annual_recurring_revenue" TEXT NOT NULL,
	"average_contract_value" TEXT NOT NULL,
	"lifetime_value" TEXT NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "business_metrics_user_id_unique" UNIQUE("user_id")
);

--> statement-breakpoint
CREATE TABLE "user_onboarding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"industry" text [] NOT NULL,
	"hours" text NOT NULL,
	"social_channels" text [] NOT NULL,
	"priorities" text [] NOT NULL,
	"has_built_agent" boolean DEFAULT false NOT NULL,
	"has_started_agent" boolean DEFAULT false NOT NULL,
	"has_monitored_agent" boolean DEFAULT false NOT NULL
);

--> statement-breakpoint
create table public.users (
	id uuid references auth.users on delete cascade not null primary key,
	email text not null,
	full_name text not null,
	created_at timestamp with time zone default now() not null,
	email_verified boolean DEFAULT false NOT NULL,
	plan "user_plans" DEFAULT 'free' NOT NULL,
	timezone text DEFAULT 'America/New_York' NOT NULL,
	agent_limit integer DEFAULT 1 NOT NULL,
	stripe_customer_id text NOT NULL
);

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
	"twitter_accounts" text DEFAULT '' NOT NULL,
	"websites" text DEFAULT '' NOT NULL
);

--> statement-breakpoint
CREATE TABLE "agent_behavior_limits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"requires_post_approval" boolean DEFAULT true NOT NULL,
	"requires_reply_approval" boolean DEFAULT true NOT NULL,
	"requires_repost_approval" boolean DEFAULT true NOT NULL,
	"requires_like_approval" boolean DEFAULT true NOT NULL,
	"post_frequency" jsonb,
	"reply_frequency" jsonb,
	"repost_frequency" jsonb,
	"like_frequency" jsonb
);

--> statement-breakpoint
CREATE TABLE "agent_data" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"clients" "agent_clients" [] NOT NULL,
	"model_provider" "agent_model_providers" NOT NULL,
	"voice_model" text NOT NULL,
	"character_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE TABLE "agent_shutdown_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"shutdown_time" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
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
	"type" "action_type" NOT NULL,
	"status" "status" NOT NULL,
	"data" jsonb NOT NULL,
	"post_at" timestamp,
	"rejection_reason" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE TABLE "agent_metrics" (
	"time" timestamp NOT NULL,
	"agent_id" uuid NOT NULL,
	"client" text NOT NULL,
	"likes_sent_count" integer DEFAULT 0 NOT NULL,
	"posts_sent_count" integer DEFAULT 0 NOT NULL,
	"replies_sent_count" integer DEFAULT 0 NOT NULL,
	"reposts_sent_count" integer DEFAULT 0 NOT NULL,
	"likes_received_count" integer DEFAULT 0 NOT NULL,
	"replies_received_count" integer DEFAULT 0 NOT NULL,
	"reposts_received_count" integer DEFAULT 0 NOT NULL,
	PRIMARY KEY("time", "agent_id", "client")
);

--> statement-breakpoint
CREATE TABLE "agent_runtime_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"start_time" timestamp NOT NULL,
	"end_time" timestamp NOT NULL,
	"logged_minutes" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE TABLE "ongoing_agent_runtime_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"start_time" timestamp NOT NULL,
	"last_health_check" timestamp NOT NULL,
	"health_check_failures" integer DEFAULT 0 NOT NULL,
	"user_time_zone" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"subscription_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"item_id" text NOT NULL,
	"price_id" text NOT NULL,
	"payment_status" "payment_status" NOT NULL,
	"subscription_status" "subscription_status" NOT NULL,
	"period_end" timestamp NOT NULL,
	"canceled_at" timestamp,
	"minutes_used" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE TABLE "blog_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	CONSTRAINT "blog_categories_name_unique" UNIQUE("name"),
	CONSTRAINT "blog_categories_slug_unique" UNIQUE("slug")
);

--> statement-breakpoint
CREATE TABLE "content_blocks" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"section_id" bigint,
	"type" "content_block_type" NOT NULL,
	"content_type" "content_type" NOT NULL,
	"content" jsonb NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);

--> statement-breakpoint
CREATE TABLE "pages" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"position" integer NOT NULL,
	"published" boolean DEFAULT false,
	"category" text,
	"icon" text,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "pages_slug_key" UNIQUE("slug")
);

--> statement-breakpoint
CREATE TABLE "blog_related_posts" (
	"blog_id" uuid NOT NULL,
	"related_id" uuid NOT NULL,
	CONSTRAINT "blog_related_posts_blog_id_related_id_pk" PRIMARY KEY("blog_id", "related_id")
);

--> statement-breakpoint
CREATE TABLE "sections" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"page_id" bigint,
	"type" "block_type" NOT NULL,
	"slug" text,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);

--> statement-breakpoint
CREATE TABLE "blog_tags" (
	"blog_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "blog_tags_blog_id_tag_id_pk" PRIMARY KEY("blog_id", "tag_id")
);

--> statement-breakpoint
CREATE TABLE "blog_user_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"profile_image" text,
	CONSTRAINT "blog_users_profiles_slug_key" UNIQUE("slug")
);

--> statement-breakpoint
CREATE TABLE "blog_users" (
	"blog_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text,
	CONSTRAINT "blog_users_blog_id_user_id_pk" PRIMARY KEY("blog_id", "user_id")
);

--> statement-breakpoint
CREATE TABLE "blogs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"meta_title" text,
	"meta_description" text,
	"hero_image" text,
	"hero_alt_text" text,
	"images" jsonb DEFAULT '[]' :: jsonb,
	"category_id" uuid,
	"content" jsonb DEFAULT '{}' :: jsonb NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"published_at" timestamp,
	"updated_at" timestamp DEFAULT now(),
	"is_published" boolean DEFAULT false,
	"word_count" integer DEFAULT 0,
	"reading_time" integer DEFAULT 0
);

--> statement-breakpoint
CREATE TABLE "tags_library" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "tags_name_key" UNIQUE("name")
);

--> statement-breakpoint
CREATE TABLE "agent_top_tweets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid () NOT NULL,
	"agent_id" uuid NOT NULL,
	"tweet" text NOT NULL,
	"likes_count" integer DEFAULT 0 NOT NULL,
	"replies_count" integer DEFAULT 0 NOT NULL,
	"reposts_count" integer DEFAULT 0 NOT NULL,
	"posted_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now () NOT NULL,
	"tweet_url" text NOT NULL
);

--> statement-breakpoint
ALTER TABLE
	"business_metrics"
ADD
	CONSTRAINT "business_metrics_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE
	"agent_top_tweets"
ADD
	CONSTRAINT "agent_top_tweets_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data" ("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"user_onboarding"
ADD
	CONSTRAINT "user_onboarding_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE
	"users"
ADD
	CONSTRAINT "users_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"users"
ADD
	CONSTRAINT "users_stripe_customer_id_unique" UNIQUE("stripe_customer_id");

ALTER TABLE
	"agent_shutdown_events"
ADD
	CONSTRAINT "agent_shutdown_events_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_shutdown_events"
ADD
	CONSTRAINT "agent_shutdown_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_auth"
ADD
	CONSTRAINT "agent_auth_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_background_data"
ADD
	CONSTRAINT "agent_background_data_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_behavior_limits"
ADD
	CONSTRAINT "agent_behavior_limits_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_data"
ADD
	CONSTRAINT "agent_data_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_data"
ADD
	CONSTRAINT "agent_data_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"templates"
ADD
	CONSTRAINT "templates_character_characters_id_fk" FOREIGN KEY ("character") REFERENCES "public"."characters"("id") ON DELETE no action ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"actions"
ADD
	CONSTRAINT "actions_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_metrics"
ADD
	CONSTRAINT "agent_metrics_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_runtime_sessions"
ADD
	CONSTRAINT "agent_runtime_sessions_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"agent_runtime_sessions"
ADD
	CONSTRAINT "agent_runtime_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"ongoing_agent_runtime_sessions"
ADD
	CONSTRAINT "ongoing_agent_runtime_sessions_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"ongoing_agent_runtime_sessions"
ADD
	CONSTRAINT "ongoing_agent_runtime_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"subscriptions"
ADD
	CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"content_blocks"
ADD
	CONSTRAINT "content_blocks_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"blog_related_posts"
ADD
	CONSTRAINT "blog_related_posts_blog_id_blogs_id_fk" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"blog_related_posts"
ADD
	CONSTRAINT "blog_related_posts_related_id_blogs_id_fk" FOREIGN KEY ("related_id") REFERENCES "public"."blogs"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"sections"
ADD
	CONSTRAINT "sections_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"blog_tags"
ADD
	CONSTRAINT "blog_tags_blog_id_blogs_id_fk" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"blog_tags"
ADD
	CONSTRAINT "blog_tags_tag_id_tags_library_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags_library"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"blog_users"
ADD
	CONSTRAINT "blog_users_blog_id_blogs_id_fk" FOREIGN KEY ("blog_id") REFERENCES "public"."blogs"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"blog_users"
ADD
	CONSTRAINT "blog_users_user_id_blog_user_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."blog_user_profiles"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"blogs"
ADD
	CONSTRAINT "blogs_category_id_blog_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."blog_categories"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE
	"onboarding_process"
ADD
	CONSTRAINT "onboarding_process_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE
	"onboarding_process"
ADD
	CONSTRAINT "onboarding_process_business_goals_id_business_goals_id_fk" FOREIGN KEY ("business_goals_id") REFERENCES "public"."business_goals"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
CREATE INDEX "idx_categories_slug" ON "blog_categories" USING btree ("slug");

--> statement-breakpoint
CREATE INDEX "idx_content_blocks_section_id" ON "content_blocks" USING btree ("section_id");

--> statement-breakpoint
CREATE INDEX "idx_content_blocks_position" ON "content_blocks" USING btree ("position");

--> statement-breakpoint
CREATE INDEX "idx_pages_slug" ON "pages" USING btree ("slug");

--> statement-breakpoint
CREATE INDEX "idx_pages_position" ON "pages" USING btree ("position");

--> statement-breakpoint
CREATE INDEX "idx_related_posts_blog_id" ON "blog_related_posts" USING btree ("blog_id");

--> statement-breakpoint
CREATE INDEX "idx_sections_page_id" ON "sections" USING btree ("page_id");

--> statement-breakpoint
CREATE INDEX "idx_sections_position" ON "sections" USING btree ("position");

--> statement-breakpoint
CREATE INDEX "idx_blog_tags_blog_id" ON "blog_tags" USING btree ("blog_id");

--> statement-breakpoint
CREATE INDEX "idx_blog_users_profiles_slug" ON "blog_user_profiles" USING btree ("slug");

--> statement-breakpoint
CREATE INDEX "idx_blog_users_blog_id" ON "blog_users" USING btree ("blog_id");

--> statement-breakpoint
CREATE UNIQUE INDEX "blogs_slug_key" ON "blogs" USING btree ("slug");

--> statement-breakpoint
CREATE INDEX "idx_blogs_slug" ON "blogs" USING btree ("slug");

--> statement-breakpoint
CREATE INDEX "idx_tags_name" ON "tags_library" USING btree ("name");

--> statement-breakpoint
CREATE VIEW "public"."page_content" AS (
	SELECT
		p.id as page_id,
		p.title as page_title,
		p.slug as page_slug,
		p.category,
		p.icon,
		p.published,
		s.id as section_id,
		s.type as section_type,
		s.slug as section_slug,
		s.position as section_position,
		cb.id as content_block_id,
		cb.type as content_type,
		cb.content_type as content_subtype,
		cb.content,
		cb.position as content_position
	FROM
		pages p
		LEFT JOIN sections s ON s.page_id = p.id
		LEFT JOIN content_blocks cb ON cb.section_id = s.id
	ORDER BY
		p.position,
		s.position,
		cb.position
);