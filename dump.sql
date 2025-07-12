

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "timescaledb" WITH SCHEMA "public";






CREATE SCHEMA IF NOT EXISTS "eliza";


ALTER SCHEMA "eliza" OWNER TO "postgres";


CREATE EXTENSION IF NOT EXISTS "pgsodium";






CREATE EXTENSION IF NOT EXISTS "fuzzystrmatch" WITH SCHEMA "public";






CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgjwt" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";






CREATE TYPE "public"."action_type" AS ENUM (
    'post',
    'quote',
    'reply',
    'like',
    'repost'
);


ALTER TYPE "public"."action_type" OWNER TO "postgres";


CREATE TYPE "public"."activity_type" AS ENUM (
    'note',
    'call',
    'email',
    'meeting',
    'task'
);


ALTER TYPE "public"."activity_type" OWNER TO "postgres";


CREATE TYPE "public"."agent_feedback_category" AS ENUM (
    'style',
    'topics',
    'tone',
    'content',
    'knowledge',
    'personality'
);


ALTER TYPE "public"."agent_feedback_category" OWNER TO "postgres";


CREATE TYPE "public"."agent_feedback_severity" AS ENUM (
    'low',
    'medium',
    'high'
);


ALTER TYPE "public"."agent_feedback_severity" OWNER TO "postgres";


CREATE TYPE "public"."analytics_card_view_options" AS ENUM (
    'total_count',
    'count_with_filters',
    'approval_count',
    'approval_rate',
    'pending_count'
);


ALTER TYPE "public"."analytics_card_view_options" OWNER TO "postgres";


CREATE TYPE "public"."annual_rec_rev_enum" AS ENUM (
    'monthly',
    'yearly'
);


ALTER TYPE "public"."annual_rec_rev_enum" OWNER TO "postgres";


CREATE TYPE "public"."avg_cont_val_enum" AS ENUM (
    'monthly',
    'yearly'
);


ALTER TYPE "public"."avg_cont_val_enum" OWNER TO "postgres";


CREATE TYPE "public"."booking_status" AS ENUM (
    'created',
    'confirmed',
    'canceled',
    'rejected',
    'rescheduled',
    'completed'
);


ALTER TYPE "public"."booking_status" OWNER TO "postgres";


CREATE TYPE "public"."error_severity" AS ENUM (
    'error',
    'warning',
    'info'
);


ALTER TYPE "public"."error_severity" OWNER TO "postgres";


CREATE TYPE "public"."generation_status" AS ENUM (
    'pending',
    'running',
    'completed',
    'refining',
    'failed'
);


ALTER TYPE "public"."generation_status" OWNER TO "postgres";


CREATE TYPE "public"."lifecycle_stage" AS ENUM (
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


ALTER TYPE "public"."lifecycle_stage" OWNER TO "postgres";


CREATE TYPE "public"."lifetime_val_enum" AS ENUM (
    'monthly',
    'yearly'
);


ALTER TYPE "public"."lifetime_val_enum" OWNER TO "postgres";


CREATE TYPE "public"."newsletter_source" AS ENUM (
    'footer',
    'landing-page',
    'contact-page',
    'manual'
);


ALTER TYPE "public"."newsletter_source" OWNER TO "postgres";


CREATE TYPE "public"."newsletter_status" AS ENUM (
    'subscribed',
    'unsubscribed',
    'bounced',
    'pending'
);


ALTER TYPE "public"."newsletter_status" OWNER TO "postgres";


CREATE TYPE "public"."overall_goals" AS ENUM (
    'brand awareness',
    'sales',
    'funnel',
    'account growth'
);


ALTER TYPE "public"."overall_goals" OWNER TO "postgres";


CREATE TYPE "public"."personal_or_brand" AS ENUM (
    'personal',
    'brand'
);


ALTER TYPE "public"."personal_or_brand" OWNER TO "postgres";


CREATE TYPE "public"."post_feedback_type" AS ENUM (
    'post',
    'reply'
);


ALTER TYPE "public"."post_feedback_type" OWNER TO "postgres";


CREATE TYPE "public"."status" AS ENUM (
    'rejected',
    'pending',
    'scheduled',
    'approved'
);


ALTER TYPE "public"."status" OWNER TO "postgres";


CREATE TYPE "public"."sync_status" AS ENUM (
    'pending',
    'in_progress',
    'completed',
    'failed'
);


ALTER TYPE "public"."sync_status" OWNER TO "postgres";


CREATE TYPE "public"."typical_post_length" AS ENUM (
    'short',
    'medium',
    'long',
    'no-preference'
);


ALTER TYPE "public"."typical_post_length" OWNER TO "postgres";


CREATE TYPE "public"."user_plans" AS ENUM (
    'free',
    'hourly',
    'monthly'
);


ALTER TYPE "public"."user_plans" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$begin
  insert into public.users (id, full_name, email, timezone, stripe_customer_id)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'email', new.raw_user_meta_data->>'timezone', new.raw_user_meta_data->>'stripe_customer_id');
  return new;
end;$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_fireflies_admin"() RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM "fireflies_users" 
        WHERE user_id = auth.jwt() ->> 'sub' 
        AND is_admin = true
    );
END;
$$;


ALTER FUNCTION "public"."is_fireflies_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."track_lifecycle_stage_change"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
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
$$;


ALTER FUNCTION "public"."track_lifecycle_stage_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_fireflies_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_fireflies_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
    new.updated_at = now();
    return new;
end;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."agent_metrics" (
    "time" timestamp without time zone NOT NULL,
    "agent_id" "uuid" NOT NULL,
    "client" "text" NOT NULL,
    "likes_sent_count" integer DEFAULT 0 NOT NULL,
    "posts_sent_count" integer DEFAULT 0 NOT NULL,
    "replies_sent_count" integer DEFAULT 0 NOT NULL,
    "reposts_sent_count" integer DEFAULT 0 NOT NULL,
    "follower_count" integer DEFAULT 0 NOT NULL,
    "following_count" integer DEFAULT 0 NOT NULL,
    "likes_received_count" integer DEFAULT 0 NOT NULL,
    "replies_received_count" integer DEFAULT 0 NOT NULL,
    "reposts_received_count" integer DEFAULT 0 NOT NULL
);


ALTER TABLE "public"."agent_metrics" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."agents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "userId" "uuid",
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "username" "text",
    "system" "text" DEFAULT ''::"text",
    "bio" "jsonb" DEFAULT '[]'::"jsonb",
    "message_examples" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "post_examples" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "topics" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "adjectives" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "knowledge" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "plugins" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "style" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "lore" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL
);


ALTER TABLE "eliza"."agents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."cache" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "key" "text" NOT NULL,
    "agentId" "uuid" NOT NULL,
    "value" "jsonb" NOT NULL,
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expiresAt" timestamp with time zone
);


ALTER TABLE "eliza"."cache" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."components" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "entityId" "uuid" NOT NULL,
    "agentId" "uuid" NOT NULL,
    "roomId" "uuid" NOT NULL,
    "worldId" "uuid",
    "sourceEntityId" "uuid",
    "type" "text" NOT NULL,
    "data" "jsonb" DEFAULT '{}'::"jsonb",
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "eliza"."components" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."embeddings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "memory_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "dim_384" "public"."vector"(384),
    "dim_512" "public"."vector"(512),
    "dim_768" "public"."vector"(768),
    "dim_1024" "public"."vector"(1024),
    "dim_1536" "public"."vector"(1536),
    "dim_3072" "public"."vector"(3072),
    CONSTRAINT "embedding_source_check" CHECK (("memory_id" IS NOT NULL))
);


ALTER TABLE "eliza"."embeddings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."entities" (
    "id" "uuid" NOT NULL,
    "agentId" "uuid" NOT NULL,
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL,
    "names" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "eliza"."entities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL,
    "entityId" "uuid" NOT NULL,
    "body" "jsonb" NOT NULL,
    "type" "text" NOT NULL,
    "roomId" "uuid" NOT NULL
);


ALTER TABLE "eliza"."logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."memories" (
    "id" "uuid" NOT NULL,
    "type" "text" NOT NULL,
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL,
    "content" "jsonb" NOT NULL,
    "entityId" "uuid",
    "agentId" "uuid" NOT NULL,
    "roomId" "uuid",
    "worldId" "uuid",
    "unique" boolean DEFAULT true NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "document_metadata_check" CHECK (
CASE
    WHEN (("metadata" ->> 'type'::"text") = 'document'::"text") THEN ("metadata" ? 'timestamp'::"text")
    ELSE true
END),
    CONSTRAINT "fragment_metadata_check" CHECK (
CASE
    WHEN (("metadata" ->> 'type'::"text") = 'fragment'::"text") THEN (("metadata" ? 'documentId'::"text") AND ("metadata" ? 'position'::"text"))
    ELSE true
END)
);


ALTER TABLE "eliza"."memories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."participants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL,
    "entityId" "uuid",
    "roomId" "uuid",
    "agentId" "uuid",
    "roomState" "text"
);


ALTER TABLE "eliza"."participants" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."relationships" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL,
    "sourceEntityId" "uuid" NOT NULL,
    "targetEntityId" "uuid" NOT NULL,
    "agentId" "uuid" NOT NULL,
    "tags" "text"[],
    "metadata" "jsonb"
);


ALTER TABLE "eliza"."relationships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."rooms" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "agentId" "uuid",
    "source" "text" NOT NULL,
    "type" "text" NOT NULL,
    "serverId" "text",
    "worldId" "uuid",
    "name" "text",
    "metadata" "jsonb",
    "channelId" "text",
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "eliza"."rooms" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."tasks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "roomId" "uuid",
    "worldId" "uuid",
    "entityId" "uuid",
    "agent_id" "uuid" NOT NULL,
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "eliza"."tasks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "eliza"."worlds" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "agentId" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "metadata" "jsonb",
    "serverId" "text" NOT NULL,
    "createdAt" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "eliza"."worlds" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."__drizzle_migrations" (
    "id" integer NOT NULL,
    "hash" "text" NOT NULL,
    "created_at" bigint
);


ALTER TABLE "public"."__drizzle_migrations" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."__drizzle_migrations_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "public"."__drizzle_migrations_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."__drizzle_migrations_id_seq" OWNED BY "public"."__drizzle_migrations"."id";



CREATE TABLE IF NOT EXISTS "public"."actions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "agent_id" "uuid" NOT NULL,
    "client" "text" NOT NULL,
    "type" "public"."action_type" NOT NULL,
    "status" "public"."status" NOT NULL,
    "data" "jsonb" NOT NULL,
    "post_at" timestamp without time zone,
    "rejection_reason" "text",
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."actions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."agent_errors" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "agent_id" "uuid" NOT NULL,
    "severity" "public"."error_severity" DEFAULT 'error'::"public"."error_severity" NOT NULL,
    "data" "jsonb" NOT NULL,
    "has_seen" boolean DEFAULT false NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."agent_errors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."agent_feedback" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "character_id" "uuid" NOT NULL,
    "user_feedback" "text" NOT NULL,
    "refined_instructions" "text" NOT NULL,
    "category" "public"."agent_feedback_category" NOT NULL,
    "severity" "public"."agent_feedback_severity" NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."agent_feedback" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."agent_top_tweets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "agent_id" "uuid" NOT NULL,
    "tweet" "text" NOT NULL,
    "likes_count" integer DEFAULT 0 NOT NULL,
    "replies_count" integer DEFAULT 0 NOT NULL,
    "reposts_count" integer DEFAULT 0 NOT NULL,
    "posted_at" timestamp without time zone NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "tweet_url" "text" NOT NULL
);


ALTER TABLE "public"."agent_top_tweets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blog_redirects" (
    "old_slug" "text" NOT NULL,
    "new_slug" "text" NOT NULL
);


ALTER TABLE "public"."blog_redirects" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."blogs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "content" "text" NOT NULL,
    "excerpt" "text",
    "meta_title" "text",
    "meta_description" "text",
    "keywords" "text",
    "featured_image" "text",
    "featured_image_alt" "text",
    "author_id" "uuid",
    "published_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"(),
    "is_published" boolean DEFAULT false,
    "category" "text",
    "tags" "text",
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."blogs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."business_financials" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "business_id" "uuid",
    "annual_recurring_revenue" "public"."annual_rec_rev_enum" NOT NULL,
    "average_contract_value" "public"."avg_cont_val_enum" NOT NULL,
    "lifetime_value" "public"."lifetime_val_enum" NOT NULL,
    "referral_source" "text",
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."business_financials" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."businesses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "name" "text" NOT NULL,
    "website" "text",
    "brand_type" "text",
    "industry" "text",
    "vertical" "text",
    "post_length" "text",
    "perspective" "text",
    "target_audience" "text",
    "conversion_funnel" "text",
    "product_description" "text",
    "audience_information" "text",
    "pitch_directions" "text",
    "competitor" "text",
    "contact_list" "text",
    "inspiration_websites" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "inspiration_accounts" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "inspiration_files" "jsonb"[] DEFAULT '{}'::"jsonb"[] NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "age_range_target" "text",
    "formality" integer DEFAULT 50 NOT NULL,
    "creativity" integer DEFAULT 50 NOT NULL,
    "educative" integer DEFAULT 50 NOT NULL,
    "conversational" integer DEFAULT 50 NOT NULL,
    "friendly" integer DEFAULT 50 NOT NULL,
    "humorous" integer DEFAULT 50 NOT NULL
);


ALTER TABLE "public"."businesses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."cal_bookings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "cal_booking_id" "text" NOT NULL,
    "cal_event_type_id" "text",
    "cal_user_id" "text",
    "contact_id" "uuid",
    "contact_email" "text" NOT NULL,
    "hubspot_contact_id" "text",
    "title" "text" NOT NULL,
    "description" "text",
    "status" "public"."booking_status" DEFAULT 'created'::"public"."booking_status" NOT NULL,
    "start_time" timestamp without time zone NOT NULL,
    "end_time" timestamp without time zone NOT NULL,
    "duration" "text",
    "time_zone" "text",
    "attendee_name" "text",
    "attendee_email" "text" NOT NULL,
    "attendee_phone" "text",
    "attendee_time_zone" "text",
    "location" "text",
    "meeting_url" "text",
    "cal_metadata" "jsonb",
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "canceled_at" timestamp without time zone,
    "rescheduled_at" timestamp without time zone,
    "completed_at" timestamp without time zone
);


ALTER TABLE "public"."cal_bookings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."cal_webhook_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "webhook_id" "text",
    "event_type" "text" NOT NULL,
    "booking_id" "text",
    "payload" "jsonb" NOT NULL,
    "processed_successfully" "text" DEFAULT 'pending'::"text",
    "error_message" "text",
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."cal_webhook_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."characters" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "name" "text" NOT NULL,
    "system" "text" DEFAULT ''::"text" NOT NULL,
    "bio" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "lore" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "adjectives" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "knowledge" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "post_examples" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "topics" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "message_examples" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "style" "jsonb" DEFAULT '{"all": [], "chat": [], "post": []}'::"jsonb" NOT NULL,
    "post_length_constraints" "jsonb" DEFAULT '{"max": 280, "min": 24}'::"jsonb" NOT NULL,
    "reply_length_constraints" "jsonb" DEFAULT '{"max": 280, "min": 24}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."characters" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."crm_activities" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "hubspot_id" "text",
    "contact_id" "uuid" NOT NULL,
    "company_id" "uuid",
    "type" "public"."activity_type" NOT NULL,
    "subject" "text",
    "body" "text",
    "outcome" "text",
    "scheduled_at" timestamp without time zone,
    "completed_at" timestamp without time zone,
    "due_date" timestamp without time zone,
    "duration_minutes" integer,
    "call_direction" "text",
    "email_direction" "text",
    "owner_user_id" "text",
    "owner_email" "text",
    "hubspot_created_at" timestamp without time zone,
    "hubspot_updated_at" timestamp without time zone,
    "last_synced_at" timestamp without time zone,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."crm_activities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."crm_companies" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "hubspot_id" "text",
    "name" "text" NOT NULL,
    "domain" "text",
    "industry" "text",
    "employee_count" integer,
    "description" "text",
    "website" "text",
    "phone" "text",
    "address" "text",
    "city" "text",
    "state" "text",
    "country" "text",
    "postal_code" "text",
    "hubspot_created_at" timestamp without time zone,
    "hubspot_updated_at" timestamp without time zone,
    "last_synced_at" timestamp without time zone,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."crm_companies" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."crm_contact_lifecycle_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "contact_id" "uuid" NOT NULL,
    "previous_stage" "public"."lifecycle_stage",
    "new_stage" "public"."lifecycle_stage" NOT NULL,
    "changed_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "sync_log_id" "uuid",
    "source" "text" DEFAULT 'hubspot_sync'::"text",
    "notes" "text",
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."crm_contact_lifecycle_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."crm_contacts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "hubspot_id" "text",
    "email" "text" NOT NULL,
    "first_name" "text",
    "last_name" "text",
    "phone" "text",
    "job_title" "text",
    "lifecycle_stage" "public"."lifecycle_stage" DEFAULT 'lead'::"public"."lifecycle_stage",
    "lead_source" "text",
    "company_id" "uuid",
    "hubspot_score" integer,
    "first_conversion_date" timestamp without time zone,
    "close_date" timestamp without time zone,
    "deal_amount" integer,
    "website" "text",
    "linkedin_url" "text",
    "twitter_url" "text",
    "address" "text",
    "city" "text",
    "state" "text",
    "country" "text",
    "postal_code" "text",
    "custom_properties" "jsonb",
    "hubspot_created_at" timestamp without time zone,
    "hubspot_updated_at" timestamp without time zone,
    "last_synced_at" timestamp without time zone,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."crm_contacts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."crm_sync_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "sync_type" "text" NOT NULL,
    "status" "public"."sync_status" DEFAULT 'pending'::"public"."sync_status" NOT NULL,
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
    "error_details" "jsonb",
    "started_at" timestamp without time zone,
    "completed_at" timestamp without time zone,
    "duration_seconds" integer,
    "last_hubspot_modified_date" timestamp without time zone,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."crm_sync_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."fireflies_users" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "text" NOT NULL,
    "email" "text",
    "name" "text",
    "is_admin" boolean DEFAULT false NOT NULL,
    "num_transcripts" integer DEFAULT 0 NOT NULL,
    "minutes_consumed" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."fireflies_users" OWNER TO "postgres";


COMMENT ON TABLE "public"."fireflies_users" IS 'Stores basic Fireflies user metadata';



COMMENT ON COLUMN "public"."fireflies_users"."user_id" IS 'Fireflies user ID (external reference)';



CREATE TABLE IF NOT EXISTS "public"."inbound_contact" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "email" "text" NOT NULL,
    "name" "text",
    "message" "text",
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."inbound_contact" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."meetings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "text",
    "meeting_id" "text" NOT NULL,
    "transcript_id" "text",
    "meeting_title" "text",
    "meeting_link" "text",
    "transcript_url" "text",
    "duration" double precision,
    "date" "date" NOT NULL,
    "participant_emails" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."meetings" OWNER TO "postgres";


COMMENT ON TABLE "public"."meetings" IS 'Meeting-level info, used for drill-downs and detailed views';



COMMENT ON COLUMN "public"."meetings"."user_id" IS 'User ID can be null for external participants not in our fireflies_users table';



COMMENT ON COLUMN "public"."meetings"."participant_emails" IS 'Array of participant email addresses';



CREATE TABLE IF NOT EXISTS "public"."newsletter" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "email" "text" NOT NULL,
    "status" "public"."newsletter_status" DEFAULT 'subscribed'::"public"."newsletter_status" NOT NULL,
    "source" "public"."newsletter_source" DEFAULT 'footer'::"public"."newsletter_source" NOT NULL,
    "subscribed_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "unsubscribed_at" timestamp without time zone,
    "last_email_sent_at" timestamp without time zone,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."newsletter" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notified_tasks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "task_id" "text" NOT NULL,
    "notified_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."notified_tasks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."onboarding" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "twitter_credentials" "jsonb",
    "personal_or_brand" "public"."personal_or_brand" NOT NULL,
    "name" "text" NOT NULL,
    "short_description" "text",
    "background" "text",
    "service_description" "text",
    "location" "text",
    "industry" "text",
    "overall_goals" "public"."overall_goals"[] DEFAULT '{}'::"public"."overall_goals"[] NOT NULL,
    "audience_target" "text",
    "target_funnel" "text",
    "account_growth_goals" "text",
    "product_description" "text",
    "product_value_proposition" "text",
    "brand_awareness_features" "text",
    "additional_goals" "text",
    "phrases" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "humor_scale" integer DEFAULT 50 NOT NULL,
    "sarcasm_scale" integer DEFAULT 50 NOT NULL,
    "imagination_scale" integer DEFAULT 50 NOT NULL,
    "optimism_scale" integer DEFAULT 50 NOT NULL,
    "empathy_scale" integer DEFAULT 50 NOT NULL,
    "humility_scale" integer DEFAULT 50 NOT NULL,
    "language_formality_scale" integer DEFAULT 50 NOT NULL,
    "language_concision_scale" integer DEFAULT 50 NOT NULL,
    "language_complexity_scale" integer DEFAULT 50 NOT NULL,
    "language_emoji_scale" integer DEFAULT 50 NOT NULL,
    "typical_post_length" integer[] DEFAULT '{15,50}'::integer[] NOT NULL,
    "typical_reply_length" integer[] DEFAULT '{15,50}'::integer[] NOT NULL,
    "additional_voice_info" "text",
    "main_twitter_account" "text",
    "other_twitter_accounts" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "websites" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "additional_references_info" "text",
    "reference_files" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "character_id" "uuid",
    "generation_status" "public"."generation_status" DEFAULT 'pending'::"public"."generation_status" NOT NULL,
    "generation_step_data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "linkedin_url" "text",
    "notify_user_on_complete" boolean DEFAULT false NOT NULL,
    "generation_started_at" timestamp without time zone,
    "generation_completed_at" timestamp without time zone,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "refinement_count" integer DEFAULT 0 NOT NULL,
    "post_behavior" "text" DEFAULT 'approval'::"text" NOT NULL,
    "like_behavior" "text" DEFAULT 'approval'::"text" NOT NULL,
    "reply_behavior" "text" DEFAULT 'approval'::"text" NOT NULL,
    "quote_behavior" "text" DEFAULT 'approval'::"text" NOT NULL,
    "repost_behavior" "text" DEFAULT 'approval'::"text" NOT NULL,
    "post_frequency" integer DEFAULT 12 NOT NULL,
    "like_frequency" integer DEFAULT 12 NOT NULL,
    "reply_frequency" integer DEFAULT 12 NOT NULL,
    "quote_frequency" integer DEFAULT 12 NOT NULL,
    "repost_frequency" integer DEFAULT 12 NOT NULL
);


ALTER TABLE "public"."onboarding" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."onboarding_process" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "agent_id" "uuid",
    "business_id" "uuid",
    "display_business_interest" boolean DEFAULT false NOT NULL,
    "notes" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "display_generation" boolean DEFAULT false NOT NULL,
    "step" integer NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "credentials" "jsonb" DEFAULT '{"twitterEmail": "", "twitterPassword": "", "twitterUsername": ""}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."onboarding_process" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."post_feedback" (
    "id" "text" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "type" "public"."post_feedback_type" NOT NULL,
    "replying_to" "text",
    "post" "text" NOT NULL,
    "thought" "text" NOT NULL,
    "adjective" "text" NOT NULL,
    "topic" "text" NOT NULL,
    "style" "jsonb" NOT NULL,
    "was_approved" boolean,
    "feedback" "text",
    "created_at" timestamp without time zone DEFAULT "now"()
);


ALTER TABLE "public"."post_feedback" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."team_analytics_daily" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "date" "date" NOT NULL,
    "average_sentiment_positive" double precision,
    "average_sentiment_neutral" double precision,
    "average_sentiment_negative" double precision,
    "average_filler_words" double precision,
    "average_questions" double precision,
    "average_talk_listen_ratio" double precision,
    "average_words_per_minute" double precision,
    "longest_monologue_duration_sec" double precision,
    "total_meetings_count" integer DEFAULT 0 NOT NULL,
    "total_meeting_notes_count" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."team_analytics_daily" OWNER TO "postgres";


COMMENT ON TABLE "public"."team_analytics_daily" IS 'Aggregated team metrics, one row per day';



COMMENT ON COLUMN "public"."team_analytics_daily"."average_sentiment_positive" IS 'Team average positive sentiment score';



COMMENT ON COLUMN "public"."team_analytics_daily"."average_sentiment_neutral" IS 'Team average neutral sentiment score';



COMMENT ON COLUMN "public"."team_analytics_daily"."average_sentiment_negative" IS 'Team average negative sentiment score';



CREATE TABLE IF NOT EXISTS "public"."temp_post_feedback_display" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "type" "public"."post_feedback_type" NOT NULL,
    "replying_to" "text",
    "post" "text" NOT NULL,
    "thought" "text" NOT NULL,
    "selected_adjective" "text" NOT NULL,
    "topic" "text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "character_id" "uuid" NOT NULL
);


ALTER TABLE "public"."temp_post_feedback_display" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tweet_dump" (
    "id" "text" NOT NULL,
    "posted_at" timestamp without time zone NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "media" "jsonb",
    "bookmark_count" integer,
    "like_count" integer,
    "quote_count" integer,
    "reply_count" integer,
    "retweet_count" integer,
    "view_count" integer,
    "author_id" "text" NOT NULL,
    "url" "text" NOT NULL,
    "quoted_tweet_id" "text",
    "full_text" "text" DEFAULT ''::"text" NOT NULL
);


ALTER TABLE "public"."tweet_dump" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_conversations_daily" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "text" NOT NULL,
    "date" "date" NOT NULL,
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
    "transcript_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_conversations_daily" OWNER TO "postgres";


COMMENT ON TABLE "public"."user_conversations_daily" IS 'Per-user, per-day breakdown of speaking behavior from Fireflies analytics';



COMMENT ON COLUMN "public"."user_conversations_daily"."talk_listen_ratio" IS 'Ratio of talking time to listening time';



COMMENT ON COLUMN "public"."user_conversations_daily"."talk_listen_pct" IS 'Percentage of time spent talking vs listening';



COMMENT ON COLUMN "public"."user_conversations_daily"."user_filler_words_diff_pct" IS 'Percentage change in filler words compared to previous period';



COMMENT ON COLUMN "public"."user_conversations_daily"."user_questions_diff_pct" IS 'Percentage change in questions asked compared to previous period';



CREATE TABLE IF NOT EXISTS "public"."user_preferences" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "analytics_card_view" "public"."analytics_card_view_options"[] DEFAULT '{total_count,count_with_filters,approval_count}'::"public"."analytics_card_view_options"[] NOT NULL
);


ALTER TABLE "public"."user_preferences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_tracking" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_tracking" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."users" (
    "id" "uuid" NOT NULL,
    "full_name" "text" NOT NULL,
    "email" "text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL,
    "email_verified" boolean DEFAULT false NOT NULL,
    "plan" "public"."user_plans" DEFAULT 'free'::"public"."user_plans" NOT NULL,
    "timezone" "text" DEFAULT 'America/New_York'::"text" NOT NULL,
    "agent_limit" integer DEFAULT 1 NOT NULL,
    "stripe_customer_id" "text" DEFAULT ''::"text" NOT NULL
);


ALTER TABLE "public"."users" OWNER TO "postgres";


ALTER TABLE ONLY "public"."__drizzle_migrations" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."__drizzle_migrations_id_seq"'::"regclass");



ALTER TABLE ONLY "eliza"."agents"
    ADD CONSTRAINT "agents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."cache"
    ADD CONSTRAINT "cache_key_agent_unique" UNIQUE ("key", "agentId");



ALTER TABLE ONLY "eliza"."cache"
    ADD CONSTRAINT "cache_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."components"
    ADD CONSTRAINT "components_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."embeddings"
    ADD CONSTRAINT "embeddings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."entities"
    ADD CONSTRAINT "entities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."entities"
    ADD CONSTRAINT "id_agent_id_unique" UNIQUE ("id", "agentId");



ALTER TABLE ONLY "eliza"."memories"
    ADD CONSTRAINT "memories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."participants"
    ADD CONSTRAINT "participants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."relationships"
    ADD CONSTRAINT "relationships_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."rooms"
    ADD CONSTRAINT "rooms_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."tasks"
    ADD CONSTRAINT "tasks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "eliza"."relationships"
    ADD CONSTRAINT "unique_relationship" UNIQUE ("sourceEntityId", "targetEntityId", "agentId");



ALTER TABLE ONLY "eliza"."worlds"
    ADD CONSTRAINT "worlds_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "TEMP_users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."__drizzle_migrations"
    ADD CONSTRAINT "__drizzle_migrations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."actions"
    ADD CONSTRAINT "actions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."agent_errors"
    ADD CONSTRAINT "agent_errors_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."agent_feedback"
    ADD CONSTRAINT "agent_feedback_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."agent_top_tweets"
    ADD CONSTRAINT "agent_top_tweets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."blog_redirects"
    ADD CONSTRAINT "blog_redirects_pkey" PRIMARY KEY ("old_slug");



ALTER TABLE ONLY "public"."blogs"
    ADD CONSTRAINT "blogs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."blogs"
    ADD CONSTRAINT "blogs_slug_unique" UNIQUE ("slug");



ALTER TABLE ONLY "public"."business_financials"
    ADD CONSTRAINT "business_financials_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."businesses"
    ADD CONSTRAINT "businesses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cal_bookings"
    ADD CONSTRAINT "cal_bookings_cal_booking_id_unique" UNIQUE ("cal_booking_id");



ALTER TABLE ONLY "public"."cal_bookings"
    ADD CONSTRAINT "cal_bookings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cal_webhook_logs"
    ADD CONSTRAINT "cal_webhook_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."characters"
    ADD CONSTRAINT "characters_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."crm_activities"
    ADD CONSTRAINT "crm_activities_hubspot_id_key" UNIQUE ("hubspot_id");



ALTER TABLE ONLY "public"."crm_activities"
    ADD CONSTRAINT "crm_activities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."crm_companies"
    ADD CONSTRAINT "crm_companies_hubspot_id_key" UNIQUE ("hubspot_id");



ALTER TABLE ONLY "public"."crm_companies"
    ADD CONSTRAINT "crm_companies_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."crm_contact_lifecycle_history"
    ADD CONSTRAINT "crm_contact_lifecycle_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."crm_contacts"
    ADD CONSTRAINT "crm_contacts_hubspot_id_key" UNIQUE ("hubspot_id");



ALTER TABLE ONLY "public"."crm_contacts"
    ADD CONSTRAINT "crm_contacts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."crm_sync_logs"
    ADD CONSTRAINT "crm_sync_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fireflies_users"
    ADD CONSTRAINT "fireflies_users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fireflies_users"
    ADD CONSTRAINT "fireflies_users_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."inbound_contact"
    ADD CONSTRAINT "inbound_contact_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."meetings"
    ADD CONSTRAINT "meetings_meeting_id_key" UNIQUE ("meeting_id");



ALTER TABLE ONLY "public"."meetings"
    ADD CONSTRAINT "meetings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."newsletter"
    ADD CONSTRAINT "newsletter_email_unique" UNIQUE ("email");



ALTER TABLE ONLY "public"."newsletter"
    ADD CONSTRAINT "newsletter_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notified_tasks"
    ADD CONSTRAINT "notified_tasks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notified_tasks"
    ADD CONSTRAINT "notified_tasks_task_id_unique" UNIQUE ("task_id");



ALTER TABLE ONLY "public"."onboarding"
    ADD CONSTRAINT "onboarding_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."onboarding_process"
    ADD CONSTRAINT "onboarding_process_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."post_feedback"
    ADD CONSTRAINT "post_feedback_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."team_analytics_daily"
    ADD CONSTRAINT "team_analytics_daily_date_key" UNIQUE ("date");



ALTER TABLE ONLY "public"."team_analytics_daily"
    ADD CONSTRAINT "team_analytics_daily_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."temp_post_feedback_display"
    ADD CONSTRAINT "temp_post_feedback_display_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tweet_dump"
    ADD CONSTRAINT "tweet_dump_id_author_id_unique" UNIQUE ("id", "author_id");



ALTER TABLE ONLY "public"."tweet_dump"
    ADD CONSTRAINT "tweet_dump_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_conversations_daily"
    ADD CONSTRAINT "user_conversations_daily_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_conversations_daily"
    ADD CONSTRAINT "user_conversations_daily_user_date_unique" UNIQUE ("user_id", "date");



ALTER TABLE ONLY "public"."user_preferences"
    ADD CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_tracking"
    ADD CONSTRAINT "user_tracking_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_embedding_memory" ON "eliza"."embeddings" USING "btree" ("memory_id");



CREATE INDEX "idx_fragments_order" ON "eliza"."memories" USING "btree" ((("metadata" ->> 'documentId'::"text")), (("metadata" ->> 'position'::"text")));



CREATE INDEX "idx_memories_document_id" ON "eliza"."memories" USING "btree" ((("metadata" ->> 'documentId'::"text")));



CREATE INDEX "idx_memories_metadata_type" ON "eliza"."memories" USING "btree" ((("metadata" ->> 'type'::"text")));



CREATE INDEX "idx_memories_type_room" ON "eliza"."memories" USING "btree" ("type", "roomId");



CREATE INDEX "idx_memories_world_id" ON "eliza"."memories" USING "btree" ("worldId");



CREATE INDEX "idx_participants_room" ON "eliza"."participants" USING "btree" ("roomId");



CREATE INDEX "idx_participants_user" ON "eliza"."participants" USING "btree" ("entityId");



CREATE INDEX "idx_relationships_users" ON "eliza"."relationships" USING "btree" ("sourceEntityId", "targetEntityId");



CREATE INDEX "agent_metrics_time_idx" ON "public"."agent_metrics" USING "btree" ("time" DESC);



CREATE INDEX "idx_blogs_published" ON "public"."blogs" USING "btree" ("published_at");



CREATE INDEX "idx_blogs_slug" ON "public"."blogs" USING "btree" ("slug");



CREATE INDEX "idx_cal_bookings_attendee_email" ON "public"."cal_bookings" USING "btree" ("attendee_email");



CREATE INDEX "idx_cal_bookings_contact_id" ON "public"."cal_bookings" USING "btree" ("contact_id");



CREATE INDEX "idx_cal_bookings_hubspot_contact_id" ON "public"."cal_bookings" USING "btree" ("hubspot_contact_id");



CREATE INDEX "idx_cal_bookings_start_time" ON "public"."cal_bookings" USING "btree" ("start_time");



CREATE INDEX "idx_cal_bookings_status" ON "public"."cal_bookings" USING "btree" ("status");



CREATE INDEX "idx_cal_webhook_logs_booking_id" ON "public"."cal_webhook_logs" USING "btree" ("booking_id");



CREATE INDEX "idx_cal_webhook_logs_event_type" ON "public"."cal_webhook_logs" USING "btree" ("event_type");



CREATE INDEX "idx_crm_activities_company_id" ON "public"."crm_activities" USING "btree" ("company_id");



CREATE INDEX "idx_crm_activities_contact_id" ON "public"."crm_activities" USING "btree" ("contact_id");



CREATE INDEX "idx_crm_activities_due_date" ON "public"."crm_activities" USING "btree" ("due_date");



CREATE INDEX "idx_crm_activities_hubspot_id" ON "public"."crm_activities" USING "btree" ("hubspot_id");



CREATE INDEX "idx_crm_activities_type" ON "public"."crm_activities" USING "btree" ("type");



CREATE INDEX "idx_crm_companies_domain" ON "public"."crm_companies" USING "btree" ("domain");



CREATE INDEX "idx_crm_companies_hubspot_id" ON "public"."crm_companies" USING "btree" ("hubspot_id");



CREATE INDEX "idx_crm_companies_last_synced_at" ON "public"."crm_companies" USING "btree" ("last_synced_at");



CREATE INDEX "idx_crm_contacts_company_id" ON "public"."crm_contacts" USING "btree" ("company_id");



CREATE INDEX "idx_crm_contacts_email" ON "public"."crm_contacts" USING "btree" ("email");



CREATE INDEX "idx_crm_contacts_hubspot_id" ON "public"."crm_contacts" USING "btree" ("hubspot_id");



CREATE INDEX "idx_crm_contacts_last_synced_at" ON "public"."crm_contacts" USING "btree" ("last_synced_at");



CREATE INDEX "idx_crm_contacts_lead_source" ON "public"."crm_contacts" USING "btree" ("lead_source");



CREATE INDEX "idx_crm_contacts_lifecycle_stage" ON "public"."crm_contacts" USING "btree" ("lifecycle_stage");



CREATE INDEX "idx_crm_sync_logs_completed_at" ON "public"."crm_sync_logs" USING "btree" ("completed_at");



CREATE INDEX "idx_crm_sync_logs_created_at" ON "public"."crm_sync_logs" USING "btree" ("created_at");



CREATE INDEX "idx_crm_sync_logs_status" ON "public"."crm_sync_logs" USING "btree" ("status");



CREATE INDEX "idx_fireflies_users_created_at" ON "public"."fireflies_users" USING "btree" ("created_at");



CREATE INDEX "idx_fireflies_users_email" ON "public"."fireflies_users" USING "btree" ("email");



CREATE INDEX "idx_fireflies_users_is_admin" ON "public"."fireflies_users" USING "btree" ("is_admin");



CREATE INDEX "idx_fireflies_users_user_id" ON "public"."fireflies_users" USING "btree" ("user_id");



CREATE INDEX "idx_fireflies_users_user_id_admin" ON "public"."fireflies_users" USING "btree" ("user_id", "is_admin");



CREATE INDEX "idx_lifecycle_history_changed_at" ON "public"."crm_contact_lifecycle_history" USING "btree" ("changed_at");



CREATE INDEX "idx_lifecycle_history_contact_id" ON "public"."crm_contact_lifecycle_history" USING "btree" ("contact_id");



CREATE INDEX "idx_lifecycle_history_contact_stage" ON "public"."crm_contact_lifecycle_history" USING "btree" ("contact_id", "changed_at");



CREATE INDEX "idx_lifecycle_history_new_stage" ON "public"."crm_contact_lifecycle_history" USING "btree" ("new_stage");



CREATE INDEX "idx_meetings_date" ON "public"."meetings" USING "btree" ("date");



CREATE INDEX "idx_meetings_meeting_id" ON "public"."meetings" USING "btree" ("meeting_id");



CREATE INDEX "idx_meetings_transcript_id" ON "public"."meetings" USING "btree" ("transcript_id");



CREATE INDEX "idx_meetings_user_date" ON "public"."meetings" USING "btree" ("user_id", "date");



CREATE INDEX "idx_meetings_user_id" ON "public"."meetings" USING "btree" ("user_id");



CREATE INDEX "idx_team_analytics_daily_date" ON "public"."team_analytics_daily" USING "btree" ("date");



CREATE INDEX "idx_user_conversations_daily_date" ON "public"."user_conversations_daily" USING "btree" ("date");



CREATE INDEX "idx_user_conversations_daily_user_date" ON "public"."user_conversations_daily" USING "btree" ("user_id", "date");



CREATE INDEX "idx_user_conversations_daily_user_id" ON "public"."user_conversations_daily" USING "btree" ("user_id");



CREATE INDEX "tweet_dump_author_id_idx" ON "public"."tweet_dump" USING "btree" ("author_id");



CREATE OR REPLACE TRIGGER "trigger_track_lifecycle_changes" AFTER UPDATE ON "public"."crm_contacts" FOR EACH ROW EXECUTE FUNCTION "public"."track_lifecycle_stage_change"();



CREATE OR REPLACE TRIGGER "ts_insert_blocker" BEFORE INSERT ON "public"."agent_metrics" FOR EACH ROW EXECUTE FUNCTION "_timescaledb_functions"."insert_blocker"();



CREATE OR REPLACE TRIGGER "update_fireflies_users_updated_at" BEFORE UPDATE ON "public"."fireflies_users" FOR EACH ROW EXECUTE FUNCTION "public"."update_fireflies_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_meetings_updated_at" BEFORE UPDATE ON "public"."meetings" FOR EACH ROW EXECUTE FUNCTION "public"."update_fireflies_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_team_analytics_daily_updated_at" BEFORE UPDATE ON "public"."team_analytics_daily" FOR EACH ROW EXECUTE FUNCTION "public"."update_fireflies_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_user_conversations_daily_updated_at" BEFORE UPDATE ON "public"."user_conversations_daily" FOR EACH ROW EXECUTE FUNCTION "public"."update_fireflies_updated_at_column"();



ALTER TABLE ONLY "eliza"."agents"
    ADD CONSTRAINT "agents_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."cache"
    ADD CONSTRAINT "cache_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."components"
    ADD CONSTRAINT "components_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."components"
    ADD CONSTRAINT "components_entityId_entities_id_fk" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."components"
    ADD CONSTRAINT "components_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."components"
    ADD CONSTRAINT "components_sourceEntityId_entities_id_fk" FOREIGN KEY ("sourceEntityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."components"
    ADD CONSTRAINT "components_worldId_worlds_id_fk" FOREIGN KEY ("worldId") REFERENCES "eliza"."worlds"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."embeddings"
    ADD CONSTRAINT "embeddings_memory_id_memories_id_fk" FOREIGN KEY ("memory_id") REFERENCES "eliza"."memories"("id");



ALTER TABLE ONLY "eliza"."entities"
    ADD CONSTRAINT "entities_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."memories"
    ADD CONSTRAINT "fk_agent" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."embeddings"
    ADD CONSTRAINT "fk_embedding_memory" FOREIGN KEY ("memory_id") REFERENCES "eliza"."memories"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."logs"
    ADD CONSTRAINT "fk_room" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."memories"
    ADD CONSTRAINT "fk_room" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."participants"
    ADD CONSTRAINT "fk_room" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."logs"
    ADD CONSTRAINT "fk_user" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."memories"
    ADD CONSTRAINT "fk_user" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."participants"
    ADD CONSTRAINT "fk_user" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."relationships"
    ADD CONSTRAINT "fk_user_a" FOREIGN KEY ("sourceEntityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."relationships"
    ADD CONSTRAINT "fk_user_b" FOREIGN KEY ("targetEntityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."logs"
    ADD CONSTRAINT "logs_entityId_entities_id_fk" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id");



ALTER TABLE ONLY "eliza"."logs"
    ADD CONSTRAINT "logs_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."memories"
    ADD CONSTRAINT "memories_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."memories"
    ADD CONSTRAINT "memories_entityId_entities_id_fk" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."memories"
    ADD CONSTRAINT "memories_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."participants"
    ADD CONSTRAINT "participants_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."participants"
    ADD CONSTRAINT "participants_entityId_entities_id_fk" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."participants"
    ADD CONSTRAINT "participants_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."relationships"
    ADD CONSTRAINT "relationships_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."relationships"
    ADD CONSTRAINT "relationships_sourceEntityId_entities_id_fk" FOREIGN KEY ("sourceEntityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."relationships"
    ADD CONSTRAINT "relationships_targetEntityId_entities_id_fk" FOREIGN KEY ("targetEntityId") REFERENCES "eliza"."entities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."rooms"
    ADD CONSTRAINT "rooms_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "eliza"."worlds"
    ADD CONSTRAINT "worlds_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."actions"
    ADD CONSTRAINT "actions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_errors"
    ADD CONSTRAINT "agent_errors_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_feedback"
    ADD CONSTRAINT "agent_feedback_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_feedback"
    ADD CONSTRAINT "agent_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_metrics"
    ADD CONSTRAINT "agent_metrics_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."agent_top_tweets"
    ADD CONSTRAINT "agent_top_tweets_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."blogs"
    ADD CONSTRAINT "blogs_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id");



ALTER TABLE ONLY "public"."business_financials"
    ADD CONSTRAINT "business_financials_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."businesses"
    ADD CONSTRAINT "businesses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."cal_bookings"
    ADD CONSTRAINT "cal_bookings_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."characters"
    ADD CONSTRAINT "characters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."crm_activities"
    ADD CONSTRAINT "crm_activities_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."crm_companies"("id");



ALTER TABLE ONLY "public"."crm_activities"
    ADD CONSTRAINT "crm_activities_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id");



ALTER TABLE ONLY "public"."crm_contact_lifecycle_history"
    ADD CONSTRAINT "crm_contact_lifecycle_history_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."crm_contact_lifecycle_history"
    ADD CONSTRAINT "crm_contact_lifecycle_history_sync_log_id_fkey" FOREIGN KEY ("sync_log_id") REFERENCES "public"."crm_sync_logs"("id");



ALTER TABLE ONLY "public"."crm_contacts"
    ADD CONSTRAINT "crm_contacts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "public"."crm_companies"("id");



ALTER TABLE ONLY "public"."onboarding"
    ADD CONSTRAINT "onboarding_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."onboarding_process"
    ADD CONSTRAINT "onboarding_process_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."onboarding_process"
    ADD CONSTRAINT "onboarding_process_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."onboarding_process"
    ADD CONSTRAINT "onboarding_process_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."onboarding"
    ADD CONSTRAINT "onboarding_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."post_feedback"
    ADD CONSTRAINT "post_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."temp_post_feedback_display"
    ADD CONSTRAINT "temp_post_feedback_display_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."temp_post_feedback_display"
    ADD CONSTRAINT "temp_post_feedback_display_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_conversations_daily"
    ADD CONSTRAINT "user_conversations_daily_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."fireflies_users"("user_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_preferences"
    ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_tracking"
    ADD CONSTRAINT "user_tracking_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Admin can insert fireflies users" ON "public"."fireflies_users" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can insert meetings" ON "public"."meetings" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can insert team analytics" ON "public"."team_analytics_daily" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can insert user conversation data" ON "public"."user_conversations_daily" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can update fireflies users" ON "public"."fireflies_users" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can update meetings" ON "public"."meetings" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can update team analytics" ON "public"."team_analytics_daily" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can update user conversation data" ON "public"."user_conversations_daily" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can view all fireflies users" ON "public"."fireflies_users" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



COMMENT ON POLICY "Admin can view all fireflies users" ON "public"."fireflies_users" IS 'Admin users can view all fireflies user profiles';



CREATE POLICY "Admin can view all meetings" ON "public"."meetings" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



COMMENT ON POLICY "Admin can view all meetings" ON "public"."meetings" IS 'Admin users can view all meeting records';



CREATE POLICY "Admin can view all team analytics" ON "public"."team_analytics_daily" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



CREATE POLICY "Admin can view all user conversations" ON "public"."user_conversations_daily" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE (("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")) AND ("fu"."is_admin" = true)))));



COMMENT ON POLICY "Admin can view all user conversations" ON "public"."user_conversations_daily" IS 'Admin users can view all user conversation analytics';



CREATE POLICY "Users can update their own fireflies profile" ON "public"."fireflies_users" FOR UPDATE USING (("user_id" = ("auth"."jwt"() ->> 'sub'::"text"))) WITH CHECK (("user_id" = ("auth"."jwt"() ->> 'sub'::"text")));



CREATE POLICY "Users can view team analytics" ON "public"."team_analytics_daily" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."fireflies_users" "fu"
  WHERE ("fu"."user_id" = ("auth"."jwt"() ->> 'sub'::"text")))));



COMMENT ON POLICY "Users can view team analytics" ON "public"."team_analytics_daily" IS 'All authenticated users can view aggregated team analytics';



CREATE POLICY "Users can view their own conversation data" ON "public"."user_conversations_daily" FOR SELECT USING (("user_id" = ("auth"."jwt"() ->> 'sub'::"text")));



COMMENT ON POLICY "Users can view their own conversation data" ON "public"."user_conversations_daily" IS 'Users can only view their own conversation analytics';



CREATE POLICY "Users can view their own fireflies profile" ON "public"."fireflies_users" FOR SELECT USING (("user_id" = ("auth"."jwt"() ->> 'sub'::"text")));



COMMENT ON POLICY "Users can view their own fireflies profile" ON "public"."fireflies_users" IS 'Regular users can only view their own profile';



CREATE POLICY "Users can view their own meetings" ON "public"."meetings" FOR SELECT USING (("user_id" = ("auth"."jwt"() ->> 'sub'::"text")));



COMMENT ON POLICY "Users can view their own meetings" ON "public"."meetings" IS 'Users can only view their own meeting records';



ALTER TABLE "public"."crm_activities" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "crm_activities_read" ON "public"."crm_activities" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "crm_activities_service_all" ON "public"."crm_activities" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."crm_companies" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "crm_companies_read" ON "public"."crm_companies" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "crm_companies_service_all" ON "public"."crm_companies" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."crm_contacts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "crm_contacts_read" ON "public"."crm_contacts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "crm_contacts_service_all" ON "public"."crm_contacts" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."crm_sync_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "crm_sync_logs_read" ON "public"."crm_sync_logs" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "crm_sync_logs_service_all" ON "public"."crm_sync_logs" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."fireflies_users" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "fireflies_users_read" ON "public"."fireflies_users" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "fireflies_users_service_all" ON "public"."fireflies_users" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."meetings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "meetings_read" ON "public"."meetings" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "meetings_service_all" ON "public"."meetings" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."team_analytics_daily" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "team_analytics_daily_read" ON "public"."team_analytics_daily" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "team_analytics_daily_service_all" ON "public"."team_analytics_daily" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."user_conversations_daily" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_conversations_daily_read" ON "public"."user_conversations_daily" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "user_conversations_daily_service_all" ON "public"."user_conversations_daily" TO "service_role" USING (true) WITH CHECK (true);





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."actions";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."agent_errors";



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "service_role";
GRANT USAGE ON SCHEMA "public" TO "authenticated";



GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "service_role";




















































































































































































GRANT ALL ON FUNCTION "public"."add_compression_policy"("hypertable" "regclass", "compress_after" "any", "if_not_exists" boolean, "schedule_interval" interval, "initial_start" timestamp with time zone, "timezone" "text", "compress_created_before" interval) TO "postgres";
GRANT ALL ON FUNCTION "public"."add_compression_policy"("hypertable" "regclass", "compress_after" "any", "if_not_exists" boolean, "schedule_interval" interval, "initial_start" timestamp with time zone, "timezone" "text", "compress_created_before" interval) TO "anon";
GRANT ALL ON FUNCTION "public"."add_compression_policy"("hypertable" "regclass", "compress_after" "any", "if_not_exists" boolean, "schedule_interval" interval, "initial_start" timestamp with time zone, "timezone" "text", "compress_created_before" interval) TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_compression_policy"("hypertable" "regclass", "compress_after" "any", "if_not_exists" boolean, "schedule_interval" interval, "initial_start" timestamp with time zone, "timezone" "text", "compress_created_before" interval) TO "service_role";



GRANT ALL ON FUNCTION "public"."add_continuous_aggregate_policy"("continuous_aggregate" "regclass", "start_offset" "any", "end_offset" "any", "schedule_interval" interval, "if_not_exists" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."add_continuous_aggregate_policy"("continuous_aggregate" "regclass", "start_offset" "any", "end_offset" "any", "schedule_interval" interval, "if_not_exists" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_continuous_aggregate_policy"("continuous_aggregate" "regclass", "start_offset" "any", "end_offset" "any", "schedule_interval" interval, "if_not_exists" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_continuous_aggregate_policy"("continuous_aggregate" "regclass", "start_offset" "any", "end_offset" "any", "schedule_interval" interval, "if_not_exists" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."add_dimension"("hypertable" "regclass", "dimension" "_timescaledb_internal"."dimension_info", "if_not_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."add_dimension"("hypertable" "regclass", "dimension" "_timescaledb_internal"."dimension_info", "if_not_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."add_dimension"("hypertable" "regclass", "dimension" "_timescaledb_internal"."dimension_info", "if_not_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_dimension"("hypertable" "regclass", "dimension" "_timescaledb_internal"."dimension_info", "if_not_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."add_dimension"("hypertable" "regclass", "column_name" "name", "number_partitions" integer, "chunk_time_interval" "anyelement", "partitioning_func" "regproc", "if_not_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."add_dimension"("hypertable" "regclass", "column_name" "name", "number_partitions" integer, "chunk_time_interval" "anyelement", "partitioning_func" "regproc", "if_not_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."add_dimension"("hypertable" "regclass", "column_name" "name", "number_partitions" integer, "chunk_time_interval" "anyelement", "partitioning_func" "regproc", "if_not_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_dimension"("hypertable" "regclass", "column_name" "name", "number_partitions" integer, "chunk_time_interval" "anyelement", "partitioning_func" "regproc", "if_not_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."add_job"("proc" "regproc", "schedule_interval" interval, "config" "jsonb", "initial_start" timestamp with time zone, "scheduled" boolean, "check_config" "regproc", "fixed_schedule" boolean, "timezone" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."add_job"("proc" "regproc", "schedule_interval" interval, "config" "jsonb", "initial_start" timestamp with time zone, "scheduled" boolean, "check_config" "regproc", "fixed_schedule" boolean, "timezone" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_job"("proc" "regproc", "schedule_interval" interval, "config" "jsonb", "initial_start" timestamp with time zone, "scheduled" boolean, "check_config" "regproc", "fixed_schedule" boolean, "timezone" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_job"("proc" "regproc", "schedule_interval" interval, "config" "jsonb", "initial_start" timestamp with time zone, "scheduled" boolean, "check_config" "regproc", "fixed_schedule" boolean, "timezone" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."add_reorder_policy"("hypertable" "regclass", "index_name" "name", "if_not_exists" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."add_reorder_policy"("hypertable" "regclass", "index_name" "name", "if_not_exists" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_reorder_policy"("hypertable" "regclass", "index_name" "name", "if_not_exists" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_reorder_policy"("hypertable" "regclass", "index_name" "name", "if_not_exists" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."add_retention_policy"("relation" "regclass", "drop_after" "any", "if_not_exists" boolean, "schedule_interval" interval, "initial_start" timestamp with time zone, "timezone" "text", "drop_created_before" interval) TO "postgres";
GRANT ALL ON FUNCTION "public"."add_retention_policy"("relation" "regclass", "drop_after" "any", "if_not_exists" boolean, "schedule_interval" interval, "initial_start" timestamp with time zone, "timezone" "text", "drop_created_before" interval) TO "anon";
GRANT ALL ON FUNCTION "public"."add_retention_policy"("relation" "regclass", "drop_after" "any", "if_not_exists" boolean, "schedule_interval" interval, "initial_start" timestamp with time zone, "timezone" "text", "drop_created_before" interval) TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_retention_policy"("relation" "regclass", "drop_after" "any", "if_not_exists" boolean, "schedule_interval" interval, "initial_start" timestamp with time zone, "timezone" "text", "drop_created_before" interval) TO "service_role";



GRANT ALL ON FUNCTION "public"."alter_job"("job_id" integer, "schedule_interval" interval, "max_runtime" interval, "max_retries" integer, "retry_period" interval, "scheduled" boolean, "config" "jsonb", "next_start" timestamp with time zone, "if_exists" boolean, "check_config" "regproc", "fixed_schedule" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."alter_job"("job_id" integer, "schedule_interval" interval, "max_runtime" interval, "max_retries" integer, "retry_period" interval, "scheduled" boolean, "config" "jsonb", "next_start" timestamp with time zone, "if_exists" boolean, "check_config" "regproc", "fixed_schedule" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."alter_job"("job_id" integer, "schedule_interval" interval, "max_runtime" interval, "max_retries" integer, "retry_period" interval, "scheduled" boolean, "config" "jsonb", "next_start" timestamp with time zone, "if_exists" boolean, "check_config" "regproc", "fixed_schedule" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."alter_job"("job_id" integer, "schedule_interval" interval, "max_runtime" interval, "max_retries" integer, "retry_period" interval, "scheduled" boolean, "config" "jsonb", "next_start" timestamp with time zone, "if_exists" boolean, "check_config" "regproc", "fixed_schedule" boolean, "initial_start" timestamp with time zone, "timezone" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."approximate_row_count"("relation" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."approximate_row_count"("relation" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."approximate_row_count"("relation" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."approximate_row_count"("relation" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."attach_tablespace"("tablespace" "name", "hypertable" "regclass", "if_not_attached" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."attach_tablespace"("tablespace" "name", "hypertable" "regclass", "if_not_attached" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."attach_tablespace"("tablespace" "name", "hypertable" "regclass", "if_not_attached" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."attach_tablespace"("tablespace" "name", "hypertable" "regclass", "if_not_attached" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."by_hash"("column_name" "name", "number_partitions" integer, "partition_func" "regproc") TO "postgres";
GRANT ALL ON FUNCTION "public"."by_hash"("column_name" "name", "number_partitions" integer, "partition_func" "regproc") TO "anon";
GRANT ALL ON FUNCTION "public"."by_hash"("column_name" "name", "number_partitions" integer, "partition_func" "regproc") TO "authenticated";
GRANT ALL ON FUNCTION "public"."by_hash"("column_name" "name", "number_partitions" integer, "partition_func" "regproc") TO "service_role";



GRANT ALL ON FUNCTION "public"."by_range"("column_name" "name", "partition_interval" "anyelement", "partition_func" "regproc") TO "postgres";
GRANT ALL ON FUNCTION "public"."by_range"("column_name" "name", "partition_interval" "anyelement", "partition_func" "regproc") TO "anon";
GRANT ALL ON FUNCTION "public"."by_range"("column_name" "name", "partition_interval" "anyelement", "partition_func" "regproc") TO "authenticated";
GRANT ALL ON FUNCTION "public"."by_range"("column_name" "name", "partition_interval" "anyelement", "partition_func" "regproc") TO "service_role";



GRANT ALL ON PROCEDURE "public"."cagg_migrate"(IN "cagg" "regclass", IN "override" boolean, IN "drop_old" boolean) TO "postgres";
GRANT ALL ON PROCEDURE "public"."cagg_migrate"(IN "cagg" "regclass", IN "override" boolean, IN "drop_old" boolean) TO "anon";
GRANT ALL ON PROCEDURE "public"."cagg_migrate"(IN "cagg" "regclass", IN "override" boolean, IN "drop_old" boolean) TO "authenticated";
GRANT ALL ON PROCEDURE "public"."cagg_migrate"(IN "cagg" "regclass", IN "override" boolean, IN "drop_old" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."chunk_compression_stats"("hypertable" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."chunk_compression_stats"("hypertable" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."chunk_compression_stats"("hypertable" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."chunk_compression_stats"("hypertable" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."chunks_detailed_size"("hypertable" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."chunks_detailed_size"("hypertable" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."chunks_detailed_size"("hypertable" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."chunks_detailed_size"("hypertable" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."compress_chunk"("uncompressed_chunk" "regclass", "if_not_compressed" boolean, "recompress" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."compress_chunk"("uncompressed_chunk" "regclass", "if_not_compressed" boolean, "recompress" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."compress_chunk"("uncompressed_chunk" "regclass", "if_not_compressed" boolean, "recompress" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."compress_chunk"("uncompressed_chunk" "regclass", "if_not_compressed" boolean, "recompress" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_hypertable"("relation" "regclass", "dimension" "_timescaledb_internal"."dimension_info", "create_default_indexes" boolean, "if_not_exists" boolean, "migrate_data" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."create_hypertable"("relation" "regclass", "dimension" "_timescaledb_internal"."dimension_info", "create_default_indexes" boolean, "if_not_exists" boolean, "migrate_data" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."create_hypertable"("relation" "regclass", "dimension" "_timescaledb_internal"."dimension_info", "create_default_indexes" boolean, "if_not_exists" boolean, "migrate_data" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_hypertable"("relation" "regclass", "dimension" "_timescaledb_internal"."dimension_info", "create_default_indexes" boolean, "if_not_exists" boolean, "migrate_data" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."create_hypertable"("relation" "regclass", "time_column_name" "name", "partitioning_column" "name", "number_partitions" integer, "associated_schema_name" "name", "associated_table_prefix" "name", "chunk_time_interval" "anyelement", "create_default_indexes" boolean, "if_not_exists" boolean, "partitioning_func" "regproc", "migrate_data" boolean, "chunk_target_size" "text", "chunk_sizing_func" "regproc", "time_partitioning_func" "regproc") TO "postgres";
GRANT ALL ON FUNCTION "public"."create_hypertable"("relation" "regclass", "time_column_name" "name", "partitioning_column" "name", "number_partitions" integer, "associated_schema_name" "name", "associated_table_prefix" "name", "chunk_time_interval" "anyelement", "create_default_indexes" boolean, "if_not_exists" boolean, "partitioning_func" "regproc", "migrate_data" boolean, "chunk_target_size" "text", "chunk_sizing_func" "regproc", "time_partitioning_func" "regproc") TO "anon";
GRANT ALL ON FUNCTION "public"."create_hypertable"("relation" "regclass", "time_column_name" "name", "partitioning_column" "name", "number_partitions" integer, "associated_schema_name" "name", "associated_table_prefix" "name", "chunk_time_interval" "anyelement", "create_default_indexes" boolean, "if_not_exists" boolean, "partitioning_func" "regproc", "migrate_data" boolean, "chunk_target_size" "text", "chunk_sizing_func" "regproc", "time_partitioning_func" "regproc") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_hypertable"("relation" "regclass", "time_column_name" "name", "partitioning_column" "name", "number_partitions" integer, "associated_schema_name" "name", "associated_table_prefix" "name", "chunk_time_interval" "anyelement", "create_default_indexes" boolean, "if_not_exists" boolean, "partitioning_func" "regproc", "migrate_data" boolean, "chunk_target_size" "text", "chunk_sizing_func" "regproc", "time_partitioning_func" "regproc") TO "service_role";



GRANT ALL ON FUNCTION "public"."decompress_chunk"("uncompressed_chunk" "regclass", "if_compressed" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."decompress_chunk"("uncompressed_chunk" "regclass", "if_compressed" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."decompress_chunk"("uncompressed_chunk" "regclass", "if_compressed" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."decompress_chunk"("uncompressed_chunk" "regclass", "if_compressed" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."delete_job"("job_id" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."delete_job"("job_id" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."delete_job"("job_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."delete_job"("job_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."detach_tablespace"("tablespace" "name", "hypertable" "regclass", "if_attached" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."detach_tablespace"("tablespace" "name", "hypertable" "regclass", "if_attached" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."detach_tablespace"("tablespace" "name", "hypertable" "regclass", "if_attached" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."detach_tablespace"("tablespace" "name", "hypertable" "regclass", "if_attached" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."detach_tablespaces"("hypertable" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."detach_tablespaces"("hypertable" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."detach_tablespaces"("hypertable" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."detach_tablespaces"("hypertable" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."difference"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."difference"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."difference"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."difference"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."disable_chunk_skipping"("hypertable" "regclass", "column_name" "name", "if_not_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."disable_chunk_skipping"("hypertable" "regclass", "column_name" "name", "if_not_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."disable_chunk_skipping"("hypertable" "regclass", "column_name" "name", "if_not_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."disable_chunk_skipping"("hypertable" "regclass", "column_name" "name", "if_not_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."dmetaphone"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."dmetaphone"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."dmetaphone"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."dmetaphone"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."dmetaphone_alt"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."dmetaphone_alt"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."dmetaphone_alt"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."dmetaphone_alt"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."drop_chunks"("relation" "regclass", "older_than" "any", "newer_than" "any", "verbose" boolean, "created_before" "any", "created_after" "any") TO "postgres";
GRANT ALL ON FUNCTION "public"."drop_chunks"("relation" "regclass", "older_than" "any", "newer_than" "any", "verbose" boolean, "created_before" "any", "created_after" "any") TO "anon";
GRANT ALL ON FUNCTION "public"."drop_chunks"("relation" "regclass", "older_than" "any", "newer_than" "any", "verbose" boolean, "created_before" "any", "created_after" "any") TO "authenticated";
GRANT ALL ON FUNCTION "public"."drop_chunks"("relation" "regclass", "older_than" "any", "newer_than" "any", "verbose" boolean, "created_before" "any", "created_after" "any") TO "service_role";



GRANT ALL ON FUNCTION "public"."enable_chunk_skipping"("hypertable" "regclass", "column_name" "name", "if_not_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."enable_chunk_skipping"("hypertable" "regclass", "column_name" "name", "if_not_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."enable_chunk_skipping"("hypertable" "regclass", "column_name" "name", "if_not_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."enable_chunk_skipping"("hypertable" "regclass", "column_name" "name", "if_not_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_telemetry_report"() TO "postgres";
GRANT ALL ON FUNCTION "public"."get_telemetry_report"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_telemetry_report"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_telemetry_report"() TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hypertable_approximate_detailed_size"("relation" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."hypertable_approximate_detailed_size"("relation" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."hypertable_approximate_detailed_size"("relation" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hypertable_approximate_detailed_size"("relation" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."hypertable_approximate_size"("hypertable" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."hypertable_approximate_size"("hypertable" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."hypertable_approximate_size"("hypertable" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hypertable_approximate_size"("hypertable" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."hypertable_compression_stats"("hypertable" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."hypertable_compression_stats"("hypertable" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."hypertable_compression_stats"("hypertable" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hypertable_compression_stats"("hypertable" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."hypertable_detailed_size"("hypertable" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."hypertable_detailed_size"("hypertable" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."hypertable_detailed_size"("hypertable" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hypertable_detailed_size"("hypertable" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."hypertable_index_size"("index_name" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."hypertable_index_size"("index_name" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."hypertable_index_size"("index_name" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hypertable_index_size"("index_name" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."hypertable_size"("hypertable" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."hypertable_size"("hypertable" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."hypertable_size"("hypertable" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hypertable_size"("hypertable" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."interpolate"("value" real, "prev" "record", "next" "record") TO "postgres";
GRANT ALL ON FUNCTION "public"."interpolate"("value" real, "prev" "record", "next" "record") TO "anon";
GRANT ALL ON FUNCTION "public"."interpolate"("value" real, "prev" "record", "next" "record") TO "authenticated";
GRANT ALL ON FUNCTION "public"."interpolate"("value" real, "prev" "record", "next" "record") TO "service_role";



GRANT ALL ON FUNCTION "public"."interpolate"("value" double precision, "prev" "record", "next" "record") TO "postgres";
GRANT ALL ON FUNCTION "public"."interpolate"("value" double precision, "prev" "record", "next" "record") TO "anon";
GRANT ALL ON FUNCTION "public"."interpolate"("value" double precision, "prev" "record", "next" "record") TO "authenticated";
GRANT ALL ON FUNCTION "public"."interpolate"("value" double precision, "prev" "record", "next" "record") TO "service_role";



GRANT ALL ON FUNCTION "public"."interpolate"("value" smallint, "prev" "record", "next" "record") TO "postgres";
GRANT ALL ON FUNCTION "public"."interpolate"("value" smallint, "prev" "record", "next" "record") TO "anon";
GRANT ALL ON FUNCTION "public"."interpolate"("value" smallint, "prev" "record", "next" "record") TO "authenticated";
GRANT ALL ON FUNCTION "public"."interpolate"("value" smallint, "prev" "record", "next" "record") TO "service_role";



GRANT ALL ON FUNCTION "public"."interpolate"("value" integer, "prev" "record", "next" "record") TO "postgres";
GRANT ALL ON FUNCTION "public"."interpolate"("value" integer, "prev" "record", "next" "record") TO "anon";
GRANT ALL ON FUNCTION "public"."interpolate"("value" integer, "prev" "record", "next" "record") TO "authenticated";
GRANT ALL ON FUNCTION "public"."interpolate"("value" integer, "prev" "record", "next" "record") TO "service_role";



GRANT ALL ON FUNCTION "public"."interpolate"("value" bigint, "prev" "record", "next" "record") TO "postgres";
GRANT ALL ON FUNCTION "public"."interpolate"("value" bigint, "prev" "record", "next" "record") TO "anon";
GRANT ALL ON FUNCTION "public"."interpolate"("value" bigint, "prev" "record", "next" "record") TO "authenticated";
GRANT ALL ON FUNCTION "public"."interpolate"("value" bigint, "prev" "record", "next" "record") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_fireflies_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_fireflies_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_fireflies_admin"() TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."levenshtein"("text", "text") TO "postgres";
GRANT ALL ON FUNCTION "public"."levenshtein"("text", "text") TO "anon";
GRANT ALL ON FUNCTION "public"."levenshtein"("text", "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."levenshtein"("text", "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."levenshtein"("text", "text", integer, integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."levenshtein"("text", "text", integer, integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."levenshtein"("text", "text", integer, integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."levenshtein"("text", "text", integer, integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."levenshtein_less_equal"("text", "text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."levenshtein_less_equal"("text", "text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."levenshtein_less_equal"("text", "text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."levenshtein_less_equal"("text", "text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."levenshtein_less_equal"("text", "text", integer, integer, integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."levenshtein_less_equal"("text", "text", integer, integer, integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."levenshtein_less_equal"("text", "text", integer, integer, integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."levenshtein_less_equal"("text", "text", integer, integer, integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."locf"("value" "anyelement", "prev" "anyelement", "treat_null_as_missing" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."locf"("value" "anyelement", "prev" "anyelement", "treat_null_as_missing" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."locf"("value" "anyelement", "prev" "anyelement", "treat_null_as_missing" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."locf"("value" "anyelement", "prev" "anyelement", "treat_null_as_missing" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."metaphone"("text", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."metaphone"("text", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."metaphone"("text", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."metaphone"("text", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."move_chunk"("chunk" "regclass", "destination_tablespace" "name", "index_destination_tablespace" "name", "reorder_index" "regclass", "verbose" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."move_chunk"("chunk" "regclass", "destination_tablespace" "name", "index_destination_tablespace" "name", "reorder_index" "regclass", "verbose" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."move_chunk"("chunk" "regclass", "destination_tablespace" "name", "index_destination_tablespace" "name", "reorder_index" "regclass", "verbose" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."move_chunk"("chunk" "regclass", "destination_tablespace" "name", "index_destination_tablespace" "name", "reorder_index" "regclass", "verbose" boolean) TO "service_role";



GRANT ALL ON PROCEDURE "public"."recompress_chunk"(IN "chunk" "regclass", IN "if_not_compressed" boolean) TO "postgres";
GRANT ALL ON PROCEDURE "public"."recompress_chunk"(IN "chunk" "regclass", IN "if_not_compressed" boolean) TO "anon";
GRANT ALL ON PROCEDURE "public"."recompress_chunk"(IN "chunk" "regclass", IN "if_not_compressed" boolean) TO "authenticated";
GRANT ALL ON PROCEDURE "public"."recompress_chunk"(IN "chunk" "regclass", IN "if_not_compressed" boolean) TO "service_role";



GRANT ALL ON PROCEDURE "public"."refresh_continuous_aggregate"(IN "continuous_aggregate" "regclass", IN "window_start" "any", IN "window_end" "any") TO "postgres";
GRANT ALL ON PROCEDURE "public"."refresh_continuous_aggregate"(IN "continuous_aggregate" "regclass", IN "window_start" "any", IN "window_end" "any") TO "anon";
GRANT ALL ON PROCEDURE "public"."refresh_continuous_aggregate"(IN "continuous_aggregate" "regclass", IN "window_start" "any", IN "window_end" "any") TO "authenticated";
GRANT ALL ON PROCEDURE "public"."refresh_continuous_aggregate"(IN "continuous_aggregate" "regclass", IN "window_start" "any", IN "window_end" "any") TO "service_role";



GRANT ALL ON FUNCTION "public"."remove_compression_policy"("hypertable" "regclass", "if_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."remove_compression_policy"("hypertable" "regclass", "if_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."remove_compression_policy"("hypertable" "regclass", "if_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."remove_compression_policy"("hypertable" "regclass", "if_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."remove_continuous_aggregate_policy"("continuous_aggregate" "regclass", "if_not_exists" boolean, "if_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."remove_continuous_aggregate_policy"("continuous_aggregate" "regclass", "if_not_exists" boolean, "if_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."remove_continuous_aggregate_policy"("continuous_aggregate" "regclass", "if_not_exists" boolean, "if_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."remove_continuous_aggregate_policy"("continuous_aggregate" "regclass", "if_not_exists" boolean, "if_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."remove_reorder_policy"("hypertable" "regclass", "if_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."remove_reorder_policy"("hypertable" "regclass", "if_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."remove_reorder_policy"("hypertable" "regclass", "if_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."remove_reorder_policy"("hypertable" "regclass", "if_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."remove_retention_policy"("relation" "regclass", "if_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."remove_retention_policy"("relation" "regclass", "if_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."remove_retention_policy"("relation" "regclass", "if_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."remove_retention_policy"("relation" "regclass", "if_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."reorder_chunk"("chunk" "regclass", "index" "regclass", "verbose" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."reorder_chunk"("chunk" "regclass", "index" "regclass", "verbose" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."reorder_chunk"("chunk" "regclass", "index" "regclass", "verbose" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."reorder_chunk"("chunk" "regclass", "index" "regclass", "verbose" boolean) TO "service_role";



GRANT ALL ON PROCEDURE "public"."run_job"(IN "job_id" integer) TO "postgres";
GRANT ALL ON PROCEDURE "public"."run_job"(IN "job_id" integer) TO "anon";
GRANT ALL ON PROCEDURE "public"."run_job"(IN "job_id" integer) TO "authenticated";
GRANT ALL ON PROCEDURE "public"."run_job"(IN "job_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."set_adaptive_chunking"("hypertable" "regclass", "chunk_target_size" "text", INOUT "chunk_sizing_func" "regproc", OUT "chunk_target_size" bigint) TO "postgres";
GRANT ALL ON FUNCTION "public"."set_adaptive_chunking"("hypertable" "regclass", "chunk_target_size" "text", INOUT "chunk_sizing_func" "regproc", OUT "chunk_target_size" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."set_adaptive_chunking"("hypertable" "regclass", "chunk_target_size" "text", INOUT "chunk_sizing_func" "regproc", OUT "chunk_target_size" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_adaptive_chunking"("hypertable" "regclass", "chunk_target_size" "text", INOUT "chunk_sizing_func" "regproc", OUT "chunk_target_size" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."set_chunk_time_interval"("hypertable" "regclass", "chunk_time_interval" "anyelement", "dimension_name" "name") TO "postgres";
GRANT ALL ON FUNCTION "public"."set_chunk_time_interval"("hypertable" "regclass", "chunk_time_interval" "anyelement", "dimension_name" "name") TO "anon";
GRANT ALL ON FUNCTION "public"."set_chunk_time_interval"("hypertable" "regclass", "chunk_time_interval" "anyelement", "dimension_name" "name") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_chunk_time_interval"("hypertable" "regclass", "chunk_time_interval" "anyelement", "dimension_name" "name") TO "service_role";



GRANT ALL ON FUNCTION "public"."set_integer_now_func"("hypertable" "regclass", "integer_now_func" "regproc", "replace_if_exists" boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."set_integer_now_func"("hypertable" "regclass", "integer_now_func" "regproc", "replace_if_exists" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."set_integer_now_func"("hypertable" "regclass", "integer_now_func" "regproc", "replace_if_exists" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_integer_now_func"("hypertable" "regclass", "integer_now_func" "regproc", "replace_if_exists" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."set_number_partitions"("hypertable" "regclass", "number_partitions" integer, "dimension_name" "name") TO "postgres";
GRANT ALL ON FUNCTION "public"."set_number_partitions"("hypertable" "regclass", "number_partitions" integer, "dimension_name" "name") TO "anon";
GRANT ALL ON FUNCTION "public"."set_number_partitions"("hypertable" "regclass", "number_partitions" integer, "dimension_name" "name") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_number_partitions"("hypertable" "regclass", "number_partitions" integer, "dimension_name" "name") TO "service_role";



GRANT ALL ON FUNCTION "public"."set_partitioning_interval"("hypertable" "regclass", "partition_interval" "anyelement", "dimension_name" "name") TO "postgres";
GRANT ALL ON FUNCTION "public"."set_partitioning_interval"("hypertable" "regclass", "partition_interval" "anyelement", "dimension_name" "name") TO "anon";
GRANT ALL ON FUNCTION "public"."set_partitioning_interval"("hypertable" "regclass", "partition_interval" "anyelement", "dimension_name" "name") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_partitioning_interval"("hypertable" "regclass", "partition_interval" "anyelement", "dimension_name" "name") TO "service_role";



GRANT ALL ON FUNCTION "public"."show_chunks"("relation" "regclass", "older_than" "any", "newer_than" "any", "created_before" "any", "created_after" "any") TO "postgres";
GRANT ALL ON FUNCTION "public"."show_chunks"("relation" "regclass", "older_than" "any", "newer_than" "any", "created_before" "any", "created_after" "any") TO "anon";
GRANT ALL ON FUNCTION "public"."show_chunks"("relation" "regclass", "older_than" "any", "newer_than" "any", "created_before" "any", "created_after" "any") TO "authenticated";
GRANT ALL ON FUNCTION "public"."show_chunks"("relation" "regclass", "older_than" "any", "newer_than" "any", "created_before" "any", "created_after" "any") TO "service_role";



GRANT ALL ON FUNCTION "public"."show_tablespaces"("hypertable" "regclass") TO "postgres";
GRANT ALL ON FUNCTION "public"."show_tablespaces"("hypertable" "regclass") TO "anon";
GRANT ALL ON FUNCTION "public"."show_tablespaces"("hypertable" "regclass") TO "authenticated";
GRANT ALL ON FUNCTION "public"."show_tablespaces"("hypertable" "regclass") TO "service_role";



GRANT ALL ON FUNCTION "public"."soundex"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."soundex"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."soundex"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."soundex"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."text_soundex"("text") TO "postgres";
GRANT ALL ON FUNCTION "public"."text_soundex"("text") TO "anon";
GRANT ALL ON FUNCTION "public"."text_soundex"("text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."text_soundex"("text") TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" smallint, "ts" smallint) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" smallint, "ts" smallint) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" smallint, "ts" smallint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" smallint, "ts" smallint) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" integer, "ts" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" integer, "ts" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" integer, "ts" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" integer, "ts" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" bigint, "ts" bigint) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" bigint, "ts" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" bigint, "ts" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" bigint, "ts" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date") TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" smallint, "ts" smallint, "offset" smallint) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" smallint, "ts" smallint, "offset" smallint) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" smallint, "ts" smallint, "offset" smallint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" smallint, "ts" smallint, "offset" smallint) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" integer, "ts" integer, "offset" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" integer, "ts" integer, "offset" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" integer, "ts" integer, "offset" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" integer, "ts" integer, "offset" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" bigint, "ts" bigint, "offset" bigint) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" bigint, "ts" bigint, "offset" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" bigint, "ts" bigint, "offset" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" bigint, "ts" bigint, "offset" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date", "origin" "date") TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date", "origin" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date", "origin" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date", "origin" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date", "offset" interval) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date", "offset" interval) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date", "offset" interval) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" "date", "offset" interval) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone, "offset" interval) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone, "offset" interval) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone, "offset" interval) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone, "offset" interval) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone, "origin" timestamp without time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone, "origin" timestamp without time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone, "origin" timestamp without time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp without time zone, "origin" timestamp without time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "offset" interval) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "offset" interval) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "offset" interval) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "offset" interval) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "origin" timestamp with time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "origin" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "origin" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "origin" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "timezone" "text", "origin" timestamp with time zone, "offset" interval) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "timezone" "text", "origin" timestamp with time zone, "offset" interval) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "timezone" "text", "origin" timestamp with time zone, "offset" interval) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket"("bucket_width" interval, "ts" timestamp with time zone, "timezone" "text", "origin" timestamp with time zone, "offset" interval) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" smallint, "ts" smallint, "start" smallint, "finish" smallint) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" smallint, "ts" smallint, "start" smallint, "finish" smallint) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" smallint, "ts" smallint, "start" smallint, "finish" smallint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" smallint, "ts" smallint, "start" smallint, "finish" smallint) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" integer, "ts" integer, "start" integer, "finish" integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" integer, "ts" integer, "start" integer, "finish" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" integer, "ts" integer, "start" integer, "finish" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" integer, "ts" integer, "start" integer, "finish" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" bigint, "ts" bigint, "start" bigint, "finish" bigint) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" bigint, "ts" bigint, "start" bigint, "finish" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" bigint, "ts" bigint, "start" bigint, "finish" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" bigint, "ts" bigint, "start" bigint, "finish" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" "date", "start" "date", "finish" "date") TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" "date", "start" "date", "finish" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" "date", "start" "date", "finish" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" "date", "start" "date", "finish" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp without time zone, "start" timestamp without time zone, "finish" timestamp without time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp without time zone, "start" timestamp without time zone, "finish" timestamp without time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp without time zone, "start" timestamp without time zone, "finish" timestamp without time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp without time zone, "start" timestamp without time zone, "finish" timestamp without time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp with time zone, "start" timestamp with time zone, "finish" timestamp with time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp with time zone, "start" timestamp with time zone, "finish" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp with time zone, "start" timestamp with time zone, "finish" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp with time zone, "start" timestamp with time zone, "finish" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp with time zone, "timezone" "text", "start" timestamp with time zone, "finish" timestamp with time zone) TO "postgres";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp with time zone, "timezone" "text", "start" timestamp with time zone, "finish" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp with time zone, "timezone" "text", "start" timestamp with time zone, "finish" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."time_bucket_gapfill"("bucket_width" interval, "ts" timestamp with time zone, "timezone" "text", "start" timestamp with time zone, "finish" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."timescaledb_post_restore"() TO "postgres";
GRANT ALL ON FUNCTION "public"."timescaledb_post_restore"() TO "anon";
GRANT ALL ON FUNCTION "public"."timescaledb_post_restore"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."timescaledb_post_restore"() TO "service_role";



GRANT ALL ON FUNCTION "public"."timescaledb_pre_restore"() TO "postgres";
GRANT ALL ON FUNCTION "public"."timescaledb_pre_restore"() TO "anon";
GRANT ALL ON FUNCTION "public"."timescaledb_pre_restore"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."timescaledb_pre_restore"() TO "service_role";



GRANT ALL ON FUNCTION "public"."track_lifecycle_stage_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."track_lifecycle_stage_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."track_lifecycle_stage_change"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_fireflies_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_fireflies_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_fireflies_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."first"("anyelement", "any") TO "postgres";
GRANT ALL ON FUNCTION "public"."first"("anyelement", "any") TO "anon";
GRANT ALL ON FUNCTION "public"."first"("anyelement", "any") TO "authenticated";
GRANT ALL ON FUNCTION "public"."first"("anyelement", "any") TO "service_role";



GRANT ALL ON FUNCTION "public"."histogram"(double precision, double precision, double precision, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."histogram"(double precision, double precision, double precision, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."histogram"(double precision, double precision, double precision, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."histogram"(double precision, double precision, double precision, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."last"("anyelement", "any") TO "postgres";
GRANT ALL ON FUNCTION "public"."last"("anyelement", "any") TO "anon";
GRANT ALL ON FUNCTION "public"."last"("anyelement", "any") TO "authenticated";
GRANT ALL ON FUNCTION "public"."last"("anyelement", "any") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "service_role";



GRANT ALL ON TABLE "public"."agent_metrics" TO "anon";
GRANT ALL ON TABLE "public"."agent_metrics" TO "authenticated";
GRANT ALL ON TABLE "public"."agent_metrics" TO "service_role";


















GRANT ALL ON TABLE "public"."__drizzle_migrations" TO "anon";
GRANT ALL ON TABLE "public"."__drizzle_migrations" TO "authenticated";
GRANT ALL ON TABLE "public"."__drizzle_migrations" TO "service_role";



GRANT ALL ON SEQUENCE "public"."__drizzle_migrations_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."__drizzle_migrations_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."__drizzle_migrations_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."actions" TO "anon";
GRANT ALL ON TABLE "public"."actions" TO "authenticated";
GRANT ALL ON TABLE "public"."actions" TO "service_role";



GRANT ALL ON TABLE "public"."agent_errors" TO "anon";
GRANT ALL ON TABLE "public"."agent_errors" TO "authenticated";
GRANT ALL ON TABLE "public"."agent_errors" TO "service_role";



GRANT ALL ON TABLE "public"."agent_feedback" TO "anon";
GRANT ALL ON TABLE "public"."agent_feedback" TO "authenticated";
GRANT ALL ON TABLE "public"."agent_feedback" TO "service_role";



GRANT ALL ON TABLE "public"."agent_top_tweets" TO "anon";
GRANT ALL ON TABLE "public"."agent_top_tweets" TO "authenticated";
GRANT ALL ON TABLE "public"."agent_top_tweets" TO "service_role";



GRANT ALL ON TABLE "public"."blog_redirects" TO "anon";
GRANT ALL ON TABLE "public"."blog_redirects" TO "authenticated";
GRANT ALL ON TABLE "public"."blog_redirects" TO "service_role";



GRANT ALL ON TABLE "public"."blogs" TO "anon";
GRANT ALL ON TABLE "public"."blogs" TO "authenticated";
GRANT ALL ON TABLE "public"."blogs" TO "service_role";



GRANT ALL ON TABLE "public"."business_financials" TO "anon";
GRANT ALL ON TABLE "public"."business_financials" TO "authenticated";
GRANT ALL ON TABLE "public"."business_financials" TO "service_role";



GRANT ALL ON TABLE "public"."businesses" TO "anon";
GRANT ALL ON TABLE "public"."businesses" TO "authenticated";
GRANT ALL ON TABLE "public"."businesses" TO "service_role";



GRANT ALL ON TABLE "public"."cal_bookings" TO "anon";
GRANT ALL ON TABLE "public"."cal_bookings" TO "authenticated";
GRANT ALL ON TABLE "public"."cal_bookings" TO "service_role";



GRANT ALL ON TABLE "public"."cal_webhook_logs" TO "anon";
GRANT ALL ON TABLE "public"."cal_webhook_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."cal_webhook_logs" TO "service_role";



GRANT ALL ON TABLE "public"."characters" TO "anon";
GRANT ALL ON TABLE "public"."characters" TO "authenticated";
GRANT ALL ON TABLE "public"."characters" TO "service_role";



GRANT ALL ON TABLE "public"."crm_activities" TO "anon";
GRANT ALL ON TABLE "public"."crm_activities" TO "authenticated";
GRANT ALL ON TABLE "public"."crm_activities" TO "service_role";



GRANT ALL ON TABLE "public"."crm_companies" TO "anon";
GRANT ALL ON TABLE "public"."crm_companies" TO "authenticated";
GRANT ALL ON TABLE "public"."crm_companies" TO "service_role";



GRANT ALL ON TABLE "public"."crm_contact_lifecycle_history" TO "anon";
GRANT ALL ON TABLE "public"."crm_contact_lifecycle_history" TO "authenticated";
GRANT ALL ON TABLE "public"."crm_contact_lifecycle_history" TO "service_role";



GRANT ALL ON TABLE "public"."crm_contacts" TO "anon";
GRANT ALL ON TABLE "public"."crm_contacts" TO "authenticated";
GRANT ALL ON TABLE "public"."crm_contacts" TO "service_role";



GRANT ALL ON TABLE "public"."crm_sync_logs" TO "anon";
GRANT ALL ON TABLE "public"."crm_sync_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."crm_sync_logs" TO "service_role";



GRANT ALL ON TABLE "public"."fireflies_users" TO "anon";
GRANT ALL ON TABLE "public"."fireflies_users" TO "authenticated";
GRANT ALL ON TABLE "public"."fireflies_users" TO "service_role";



GRANT ALL ON TABLE "public"."inbound_contact" TO "anon";
GRANT ALL ON TABLE "public"."inbound_contact" TO "authenticated";
GRANT ALL ON TABLE "public"."inbound_contact" TO "service_role";



GRANT ALL ON TABLE "public"."meetings" TO "anon";
GRANT ALL ON TABLE "public"."meetings" TO "authenticated";
GRANT ALL ON TABLE "public"."meetings" TO "service_role";



GRANT ALL ON TABLE "public"."newsletter" TO "anon";
GRANT ALL ON TABLE "public"."newsletter" TO "authenticated";
GRANT ALL ON TABLE "public"."newsletter" TO "service_role";



GRANT ALL ON TABLE "public"."notified_tasks" TO "anon";
GRANT ALL ON TABLE "public"."notified_tasks" TO "authenticated";
GRANT ALL ON TABLE "public"."notified_tasks" TO "service_role";



GRANT ALL ON TABLE "public"."onboarding" TO "anon";
GRANT ALL ON TABLE "public"."onboarding" TO "authenticated";
GRANT ALL ON TABLE "public"."onboarding" TO "service_role";



GRANT ALL ON TABLE "public"."onboarding_process" TO "anon";
GRANT ALL ON TABLE "public"."onboarding_process" TO "authenticated";
GRANT ALL ON TABLE "public"."onboarding_process" TO "service_role";



GRANT ALL ON TABLE "public"."post_feedback" TO "anon";
GRANT ALL ON TABLE "public"."post_feedback" TO "authenticated";
GRANT ALL ON TABLE "public"."post_feedback" TO "service_role";



GRANT ALL ON TABLE "public"."team_analytics_daily" TO "anon";
GRANT ALL ON TABLE "public"."team_analytics_daily" TO "authenticated";
GRANT ALL ON TABLE "public"."team_analytics_daily" TO "service_role";



GRANT ALL ON TABLE "public"."temp_post_feedback_display" TO "anon";
GRANT ALL ON TABLE "public"."temp_post_feedback_display" TO "authenticated";
GRANT ALL ON TABLE "public"."temp_post_feedback_display" TO "service_role";



GRANT ALL ON TABLE "public"."tweet_dump" TO "anon";
GRANT ALL ON TABLE "public"."tweet_dump" TO "authenticated";
GRANT ALL ON TABLE "public"."tweet_dump" TO "service_role";



GRANT ALL ON TABLE "public"."user_conversations_daily" TO "anon";
GRANT ALL ON TABLE "public"."user_conversations_daily" TO "authenticated";
GRANT ALL ON TABLE "public"."user_conversations_daily" TO "service_role";



GRANT ALL ON TABLE "public"."user_preferences" TO "anon";
GRANT ALL ON TABLE "public"."user_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."user_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."user_tracking" TO "anon";
GRANT ALL ON TABLE "public"."user_tracking" TO "authenticated";
GRANT ALL ON TABLE "public"."user_tracking" TO "service_role";



GRANT ALL ON TABLE "public"."users" TO "anon";
GRANT ALL ON TABLE "public"."users" TO "authenticated";
GRANT ALL ON TABLE "public"."users" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "service_role";






























RESET ALL;
