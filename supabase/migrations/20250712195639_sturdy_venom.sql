-- FUCK THIS SHIT
-- we need to transfer data over as we create these tables

-- delete all old rows from the characters table
delete from characters;

CREATE SCHEMA "agents";
--> statement-breakpoint
CREATE TYPE "public"."agent_client" AS ENUM('twitter', 'linkedin');--> statement-breakpoint
CREATE TYPE "public"."agent_status" AS ENUM('stopped', 'running', 'starting');--> statement-breakpoint
CREATE TYPE "public"."agent_user_logs_level" AS ENUM('error', 'warn', 'info', 'other');--> statement-breakpoint
CREATE TYPE "public"."memory_type" AS ENUM('message', 'post', 'interaction', 'knowledge', 'system');--> statement-breakpoint
ALTER TYPE "public"."status" ADD VALUE 'failed';--> statement-breakpoint

CREATE TABLE "user_metadata" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"timezone" text DEFAULT 'America/New_York' NOT NULL,
	"country" text DEFAULT 'us' NOT NULL,
	"state" text,
	"city" text,
	"zip" text
);
-- create a row for every user in the users table, set timezone to the timezone column of the users table, set country to 'us'
insert into user_metadata (user_id, timezone, country)
select id, timezone, 'us' from users;

ALTER TABLE "users" DROP COLUMN "timezone";--> statement-breakpoint

--> statement-breakpoint
-- this stays empty
CREATE TABLE "agents"."agent_coordination" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"owner_instance_id" text,
	"last_status_update" timestamp DEFAULT now() NOT NULL,
	"failover_count" real DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agent_coordination_agent_id_unique" UNIQUE("agent_id")
);


--> statement-breakpoint
-- this stays empty
CREATE TABLE "agents"."agent_locks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"instance_id" text NOT NULL,
	"lock_key" text NOT NULL,
	"acquired_at" timestamp DEFAULT now() NOT NULL,
	"last_heartbeat" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agent_locks_agent_id_unique" UNIQUE("agent_id")
);
--> statement-breakpoint
-- this stays empty
CREATE TABLE "agents"."agent_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"level" text NOT NULL,
	"message" text NOT NULL,
	"data" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);



--> statement-breakpoint
-- leave empty
CREATE TABLE "agents"."agent_user_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid,
	"level" "agent_user_logs_level" NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agents"."cache" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cache_agent_id_key_unique" UNIQUE("agent_id","key")
);
CREATE TABLE "agents"."memories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"type" "memory_type" NOT NULL,
	"content" jsonb NOT NULL,
	"embedding" vector(1024),
	"similarity" real,
	"platform_id" text,
	"parent_id" uuid,
	"context_id" text,
	"context_type" text,
	"user_id" text,
	"importance" real DEFAULT 1,
	"feedback" jsonb,
	"access_count" real DEFAULT 0,
	"last_accessed" timestamp,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);


CREATE TABLE "agents"."credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"client" "agent_client" NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE TABLE "agents"."agents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"user_id" uuid,
	"character_id" uuid,
	"client" "agent_client" NOT NULL,
	"status" "agent_status" DEFAULT 'stopped' NOT NULL,
	"last_activity" timestamp,
	"credentials_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
CREATE TABLE "agents"."agent_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid,
	"settings" jsonb NOT NULL
);

BEGIN;

-- Migration to transform eliza.agents data into new agents schema
WITH inserted_credentials AS (
  -- Step 1: Insert credentials and return IDs
  INSERT INTO agents.credentials (user_id, client, data)
  SELECT 
    ea."userId",
    'twitter'::agent_client,
    jsonb_build_object(
      'client', 'twitter',
      'username', ea.settings->>'TWITTER_USERNAME',
      'email', ea.settings->>'TWITTER_EMAIL',
      'password', ea.settings->>'TWITTER_PASSWORD'
    )
  FROM eliza.agents ea
  RETURNING id AS credential_id, user_id
),
inserted_characters AS (
  -- Step 2: Insert characters and return IDs
  INSERT INTO public.characters (
    user_id, name, system, bio, lore, adjectives, knowledge, 
    post_examples, topics, message_examples, style
  )
  SELECT 
    ea."userId",
    ea.name,
    COALESCE(ea.system, ''),
    -- Convert bio from jsonb to text array
    CASE 
      WHEN jsonb_typeof(ea.bio) = 'array' THEN 
        ARRAY(SELECT jsonb_array_elements_text(ea.bio))
      WHEN jsonb_typeof(ea.bio) = 'string' THEN 
        ARRAY[ea.bio #>> '{}']
      ELSE ARRAY[]::text[]
    END,
    -- Convert jsonb arrays to text arrays
    ARRAY(SELECT jsonb_array_elements_text(ea.lore)),
    ARRAY(SELECT jsonb_array_elements_text(ea.adjectives)),
    ARRAY(SELECT jsonb_array_elements_text(ea.knowledge)),
    ARRAY(SELECT jsonb_array_elements_text(ea.post_examples)),
    ARRAY(SELECT jsonb_array_elements_text(ea.topics)),
    ea.message_examples,
    -- Convert style object, ensuring required fields exist
    jsonb_build_object(
      'all', COALESCE(ea.style->'all', '[]'::jsonb),
      'chat', COALESCE(ea.style->'chat', '[]'::jsonb),
      'post', COALESCE(ea.style->'post', '[]'::jsonb)
    )
  FROM eliza.agents ea
  RETURNING id AS character_id, user_id
),
inserted_agents AS (
  -- Step 3: Insert agents using credential IDs
  INSERT INTO agents.agents (name, user_id, character_id, client, credentials_id)
  SELECT 
    ea.name,
    ea."userId",
    ic.character_id,
    'twitter'::agent_client,
    icred.credential_id
  FROM eliza.agents ea
  JOIN inserted_credentials icred ON ea."userId" = icred.user_id
  JOIN inserted_characters ic ON ea."userId" = ic.user_id
  RETURNING id AS agent_id, user_id
)
-- Step 3: Insert agent settings using agent IDs
INSERT INTO agents.agent_settings (agent_id, settings)
SELECT 
  ia.agent_id,
  jsonb_build_object(
    'client', 'twitter',
    'timelines', jsonb_build_array(
      jsonb_build_object('name', 'home', 'enabled', true),
      jsonb_build_object('name', 'following', 'enabled', true)
    ),
    'likeBehavior', ea.settings->>'LIKE_BEHAVIOR',
    'postBehavior', ea.settings->>'POST_BEHAVIOR',
    'twitterEmail', ea.settings->>'TWITTER_EMAIL',
    'quoteBehavior', ea.settings->>'QUOTE_BEHAVIOR',
    'replyBehavior', ea.settings->>'REPLY_BEHAVIOR',
    'repostBehavior', ea.settings->>'REPOST_BEHAVIOR',
    'maxLikesPerWeek', ea.settings->>'MAX_LIKES_PER_DAY',
    'maxPostsPerWeek', ea.settings->>'MAX_POSTS_PER_DAY',
    'maxQuotesPerWeek', ea.settings->>'MAX_QUOTES_PER_DAY',
    'maxRepliesPerWeek', ea.settings->>'MAX_REPLIES_PER_DAY',
    'maxRepostsPerWeek', ea.settings->>'MAX_REPOSTS_PER_DAY'
  )
FROM eliza.agents ea
JOIN inserted_agents ia ON ea."userId" = ia.user_id;

COMMIT;

ALTER TABLE "public"."actions" DROP CONSTRAINT "actions_agent_id_agents_id_fk";
--> statement-breakpoint
ALTER TABLE "public"."agent_metrics" DROP CONSTRAINT "agent_metrics_agent_id_agents_id_fk";
--> statement-breakpoint
ALTER TABLE "public"."agent_top_tweets" DROP CONSTRAINT "agent_top_tweets_agent_id_agents_id_fk";
--> statement-breakpoint

--> statement-breakpoint
ALTER TABLE "onboarding_process" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."agents" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."cache" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."components" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."embeddings" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."entities" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."logs" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."memories" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."participants" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."relationships" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."rooms" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."tasks" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "eliza"."worlds" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_tracking" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tweet_dump" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "onboarding_process" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."agents" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."cache" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."components" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."embeddings" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."entities" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."logs" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."memories" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."participants" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."relationships" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."rooms" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."tasks" CASCADE;--> statement-breakpoint
DROP TABLE "eliza"."worlds" CASCADE;--> statement-breakpoint
DROP TABLE "user_tracking" CASCADE;--> statement-breakpoint
DROP TABLE "tweet_dump" CASCADE;--> statement-breakpoint

-- delete all actions
delete from actions;

-- delete all agent_metrics
delete from agent_metrics; 

-- delete all agent_top_tweets
delete from agent_top_tweets;

-- delete all agent_feedback
delete from agent_feedback;

-- delete all agent_errors
delete from agent_errors;


ALTER TABLE "public"."actions" ALTER COLUMN "client" SET DATA TYPE "public"."agent_client" USING "client"::"public"."agent_client";--> statement-breakpoint
ALTER TABLE "public"."user_metadata" ADD CONSTRAINT "user_metadata_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agent_coordination" ADD CONSTRAINT "agent_coordination_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agent_locks" ADD CONSTRAINT "agent_locks_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agent_logs" ADD CONSTRAINT "agent_logs_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agent_settings" ADD CONSTRAINT "agent_settings_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agent_user_logs" ADD CONSTRAINT "agent_user_logs_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_credentials_id_credentials_id_fk" FOREIGN KEY ("credentials_id") REFERENCES "agents"."credentials"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."cache" ADD CONSTRAINT "cache_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."credentials" ADD CONSTRAINT "credentials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD CONSTRAINT "memories_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "memories_agent_id_idx" ON "agents"."memories" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "memories_context_idx" ON "agents"."memories" USING btree ("context_id","context_type");--> statement-breakpoint
CREATE INDEX "memories_created_at_idx" ON "agents"."memories" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "memories_importance_idx" ON "agents"."memories" USING btree ("importance");--> statement-breakpoint
ALTER TABLE "public"."actions" ADD CONSTRAINT "actions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public"."agent_metrics" ADD CONSTRAINT "agent_metrics_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public"."agent_top_tweets" ADD CONSTRAINT "agent_top_tweets_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

ALTER TABLE "public"."characters" DROP COLUMN "post_length_constraints";--> statement-breakpoint
ALTER TABLE "public"."characters" DROP COLUMN "reply_length_constraints";--> statement-breakpoint
DROP SCHEMA "eliza";

CREATE OR REPLACE FUNCTION pg_try_advisory_lock(key bigint)
RETURNS boolean LANGUAGE sql SECURITY DEFINER
AS $$ SELECT pg_try_advisory_lock(key); $$;

CREATE OR REPLACE FUNCTION pg_advisory_unlock(key bigint)
RETURNS boolean LANGUAGE sql SECURITY DEFINER  
AS $$ SELECT pg_advisory_unlock(key); $$;

CREATE OR REPLACE FUNCTION pg_advisory_unlock_all()
RETURNS void LANGUAGE sql SECURITY DEFINER
AS $$ SELECT pg_advisory_unlock_all(); $$;

GRANT EXECUTE ON FUNCTION pg_try_advisory_lock(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION pg_advisory_unlock(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION pg_advisory_unlock_all() TO authenticated;

ALTER TABLE agents.agent_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents.agent_coordination ENABLE ROW LEVEL SECURITY;
   
CREATE POLICY "Allow all operations on agent_locks" ON agents.agent_locks FOR ALL USING (true);
CREATE POLICY "Allow all operations on agent_coordination" ON agents.agent_coordination FOR ALL USING (true);

