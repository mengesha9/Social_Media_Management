-- so now that we dropped everything and are at a clean slate
-- we recreate everything, but we do it right this time.

-- ? ============ extensions ============
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- ? ============ types ============
CREATE TYPE "public"."status" AS ENUM('rejected', 'pending', 'scheduled', 'approved');--> statement-breakpoint
CREATE TYPE "public"."action_type" AS ENUM('post', 'quote', 'reply', 'like', 'repost');--> statement-breakpoint
CREATE TYPE "public"."avg_cont_val_enum" AS ENUM('monthly', 'yearly');--> statement-breakpoint
CREATE TYPE "public"."annual_rec_rev_enum" AS ENUM('monthly', 'yearly');--> statement-breakpoint
CREATE TYPE "public"."lifetime_val_enum" AS ENUM('monthly', 'yearly');--> statement-breakpoint
CREATE TYPE "public"."inbound_location" AS ENUM('footer', 'contact-page');--> statement-breakpoint
CREATE TYPE "public"."newsletter_source" AS ENUM('footer', 'landing-page', 'contact-page', 'manual');
CREATE TYPE "public"."newsletter_status" AS ENUM('subscribed', 'unsubscribed', 'bounced', 'pending');

-- ? ============ eliza ============
CREATE SCHEMA "eliza";
--> statement-breakpoint
CREATE TABLE "eliza"."agents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"userId" uuid,
	"createdAt" timestamptz DEFAULT now() NOT NULL,
	"updatedAt" timestamptz DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"username" text,
	"system" text DEFAULT '',
	"bio" jsonb DEFAULT '[]'::jsonb,
	"message_examples" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"post_examples" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"topics" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"adjectives" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"knowledge" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"plugins" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"style" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eliza"."cache" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"agentId" uuid NOT NULL,
	"value" jsonb NOT NULL,
	"createdAt" timestamptz DEFAULT now() NOT NULL,
	"expiresAt" timestamptz,
	CONSTRAINT "cache_key_agent_unique" UNIQUE("key","agentId")
);
--> statement-breakpoint
CREATE TABLE "eliza"."components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entityId" uuid NOT NULL,
	"agentId" uuid NOT NULL,
	"roomId" uuid NOT NULL,
	"worldId" uuid,
	"sourceEntityId" uuid,
	"type" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb,
	"createdAt" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eliza"."embeddings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"memory_id" uuid,
	"created_at" timestamptz DEFAULT now() NOT NULL,
	"dim_384" vector(384),
	"dim_512" vector(512),
	"dim_768" vector(768),
	"dim_1024" vector(1024),
	"dim_1536" vector(1536),
	"dim_3072" vector(3072),
	CONSTRAINT "embedding_source_check" CHECK ("memory_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "eliza"."entities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agentId" uuid NOT NULL,
	"createdAt" timestamptz DEFAULT now() NOT NULL,
	"names" text[] DEFAULT '{}'::text[] NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "id_agent_id_unique" UNIQUE("id","agentId")
);
--> statement-breakpoint
CREATE TABLE "eliza"."logs" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"createdAt" timestamptz DEFAULT now() NOT NULL,
	"entityId" uuid NOT NULL,
	"body" jsonb NOT NULL,
	"type" text NOT NULL,
	"roomId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eliza"."memories" (
	"id" uuid PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"createdAt" timestamptz DEFAULT now() NOT NULL,
	"content" jsonb NOT NULL,
	"entityId" uuid,
	"agentId" uuid NOT NULL,
	"roomId" uuid,
	"worldId" uuid,
	"unique" boolean DEFAULT true NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "fragment_metadata_check" CHECK (
              CASE 
                  WHEN metadata->>'type' = 'fragment' THEN
                      metadata ? 'documentId' AND 
                      metadata ? 'position'
                  ELSE true
              END
          ),
	CONSTRAINT "document_metadata_check" CHECK (
              CASE 
                  WHEN metadata->>'type' = 'document' THEN
                      metadata ? 'timestamp'
                  ELSE true
              END
          )
);
--> statement-breakpoint
CREATE TABLE "eliza"."participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"createdAt" timestamptz DEFAULT now() NOT NULL,
	"entityId" uuid,
	"roomId" uuid,
	"agentId" uuid,
	"roomState" text
);
--> statement-breakpoint
CREATE TABLE "eliza"."relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"createdAt" timestamptz DEFAULT now() NOT NULL,
	"sourceEntityId" uuid NOT NULL,
	"targetEntityId" uuid NOT NULL,
	"agentId" uuid NOT NULL,
	"tags" text[],
	"metadata" jsonb,
	CONSTRAINT "unique_relationship" UNIQUE("sourceEntityId","targetEntityId","agentId")
);
--> statement-breakpoint
CREATE TABLE "eliza"."rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agentId" uuid,
	"source" text NOT NULL,
	"type" text NOT NULL,
	"serverId" text,
	"worldId" uuid,
	"name" text,
	"metadata" jsonb,
	"channelId" text,
	"createdAt" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eliza"."tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"roomId" uuid,
	"worldId" uuid,
	"entityId" uuid,
	"agent_id" uuid NOT NULL,
	"tags" text[] DEFAULT '{}'::text[],
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "eliza"."worlds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agentId" uuid NOT NULL,
	"name" text NOT NULL,
	"metadata" jsonb,
	"serverId" text NOT NULL,
	"createdAt" timestamptz DEFAULT now() NOT NULL
);

-- ? ============ squib tables ============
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

CREATE TABLE "onboarding_process" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"agent_id" uuid,
	"business_id" uuid,
	"display_business_interest" boolean DEFAULT false NOT NULL,
	"notes" text[] DEFAULT '{}' NOT NULL,
	"display_generation" boolean DEFAULT false NOT NULL,
	"step" integer NOT NULL,

	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "characters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"credentials" jsonb,
	"name" text NOT NULL,
	"username" text NOT NULL,
	"websites" text NOT NULL,
	"error" text,
	"finished_at" timestamp,
	"system" text NOT NULL,
	"bio" text[] NOT NULL,
	"lore" text[] NOT NULL,
	"adjectives" text[] NOT NULL,
	"knowledge" text[] NOT NULL,
	"post_examples" text[] NOT NULL,
	"topics" text[] NOT NULL,
	"message_examples" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"style" jsonb NOT NULL
);

CREATE TABLE "agent_metrics" (
	"time" timestamp NOT NULL,
	"agent_id" uuid NOT NULL,
	"client" text NOT NULL,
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

CREATE TABLE "agent_top_tweets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"tweet" text NOT NULL,
	"likes_count" integer DEFAULT 0 NOT NULL,
	"replies_count" integer DEFAULT 0 NOT NULL,
	"reposts_count" integer DEFAULT 0 NOT NULL,
	"posted_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"tweet_url" text NOT NULL
);

CREATE TABLE "business_financials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid,
	"annual_recurring_revenue" "annual_rec_rev_enum" NOT NULL,
	"average_contract_value" "avg_cont_val_enum" NOT NULL,
	"lifetime_value" "lifetime_val_enum" NOT NULL,
	"referral_source" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"name" text NOT NULL,
	"website" text,
	"brand_type" text NOT NULL,
	"brand_voice" text NOT NULL,
	"vertical" text NOT NULL,
	"post_length" text NOT NULL,
	"perspective" text NOT NULL,
	"target_audience" text NOT NULL,
	"conversion_funnel" text,
	"product_description" text,
	"audience_information" text,
	"pitch_directions" text,
	"product_explanation" text,
	"agent_focus" text NOT NULL,
	"competitor" text,
	"contact_list" text,
	"credentials" jsonb DEFAULT '{"twitterUsername":"","twitterEmail":"","twitterPassword":""}'::jsonb NOT NULL,
	"inspiration_websites" text[] DEFAULT '{}' NOT NULL,
	"inspiration_accounts" text[] DEFAULT '{}' NOT NULL,
	"inspiration_files" jsonb[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "inbound_contact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"location" "inbound_location" NOT NULL,
	"email" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"company_name" text,
	"job_title" text,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "user_tracking" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "newsletter" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"status" "newsletter_status" DEFAULT 'subscribed' NOT NULL,
	"source" "newsletter_source" DEFAULT 'footer' NOT NULL,
	"subscribed_at" timestamp DEFAULT now() NOT NULL,
	"unsubscribed_at" timestamp,
	"last_email_sent_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "newsletter_email_unique" UNIQUE("email")
);

CREATE TABLE "agent_tweet_data_dump" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_name" text,
	"author_id" text,
	"type" text,
	"tweet_created_at" timestamp,
	"tweet_id" text NOT NULL,
	"tweet_data" jsonb NOT NULL,
	"scraped_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "blog_redirects" (
	"old_slug" text PRIMARY KEY NOT NULL,
	"new_slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blogs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"content" text NOT NULL,
	"excerpt" text,
	"meta_title" text,
	"meta_description" text,
	"keywords" text,
	"featured_image" text,
	"featured_image_alt" text,
	"author_id" uuid,
	"published_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	"is_published" boolean DEFAULT false,
	"category" text,
	"tags" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "blogs_slug_unique" UNIQUE("slug")
);

-- ? ========== Constraints =============
ALTER TABLE "blogs" ADD CONSTRAINT "blogs_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_tweet_data_dump" ADD CONSTRAINT "agent_tweet_data_dump_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "actions" ADD CONSTRAINT "actions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD CONSTRAINT "onboarding_process_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD CONSTRAINT "onboarding_process_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD CONSTRAINT "onboarding_process_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."agents" ADD CONSTRAINT "agents_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."cache" ADD CONSTRAINT "cache_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."components" ADD CONSTRAINT "components_entityId_entities_id_fk" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."components" ADD CONSTRAINT "components_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."components" ADD CONSTRAINT "components_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."components" ADD CONSTRAINT "components_worldId_worlds_id_fk" FOREIGN KEY ("worldId") REFERENCES "eliza"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."components" ADD CONSTRAINT "components_sourceEntityId_entities_id_fk" FOREIGN KEY ("sourceEntityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."embeddings" ADD CONSTRAINT "embeddings_memory_id_memories_id_fk" FOREIGN KEY ("memory_id") REFERENCES "eliza"."memories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."embeddings" ADD CONSTRAINT "fk_embedding_memory" FOREIGN KEY ("memory_id") REFERENCES "eliza"."memories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."entities" ADD CONSTRAINT "entities_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."logs" ADD CONSTRAINT "logs_entityId_entities_id_fk" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."logs" ADD CONSTRAINT "logs_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."logs" ADD CONSTRAINT "fk_room" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."logs" ADD CONSTRAINT "fk_user" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."memories" ADD CONSTRAINT "memories_entityId_entities_id_fk" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."memories" ADD CONSTRAINT "memories_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."memories" ADD CONSTRAINT "memories_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."memories" ADD CONSTRAINT "fk_room" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."memories" ADD CONSTRAINT "fk_user" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."memories" ADD CONSTRAINT "fk_agent" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."participants" ADD CONSTRAINT "participants_entityId_entities_id_fk" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."participants" ADD CONSTRAINT "participants_roomId_rooms_id_fk" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."participants" ADD CONSTRAINT "participants_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."participants" ADD CONSTRAINT "fk_room" FOREIGN KEY ("roomId") REFERENCES "eliza"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."participants" ADD CONSTRAINT "fk_user" FOREIGN KEY ("entityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."relationships" ADD CONSTRAINT "relationships_sourceEntityId_entities_id_fk" FOREIGN KEY ("sourceEntityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."relationships" ADD CONSTRAINT "relationships_targetEntityId_entities_id_fk" FOREIGN KEY ("targetEntityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."relationships" ADD CONSTRAINT "relationships_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."relationships" ADD CONSTRAINT "fk_user_a" FOREIGN KEY ("sourceEntityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."relationships" ADD CONSTRAINT "fk_user_b" FOREIGN KEY ("targetEntityId") REFERENCES "eliza"."entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."rooms" ADD CONSTRAINT "rooms_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eliza"."worlds" ADD CONSTRAINT "worlds_agentId_agents_id_fk" FOREIGN KEY ("agentId") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_metrics" ADD CONSTRAINT "agent_metrics_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_top_tweets" ADD CONSTRAINT "agent_top_tweets_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_financials" ADD CONSTRAINT "business_financials_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_tracking" ADD CONSTRAINT "user_tracking_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

-- ? ============ Indicies ==========

CREATE INDEX "idx_embedding_memory" ON "eliza"."embeddings" USING btree ("memory_id");--> statement-breakpoint
CREATE INDEX "idx_memories_type_room" ON "eliza"."memories" USING btree ("type","roomId");--> statement-breakpoint
CREATE INDEX "idx_memories_world_id" ON "eliza"."memories" USING btree ("worldId");--> statement-breakpoint
CREATE INDEX "idx_memories_metadata_type" ON "eliza"."memories" USING btree (((metadata->>'type')));--> statement-breakpoint
CREATE INDEX "idx_memories_document_id" ON "eliza"."memories" USING btree (((metadata->>'documentId')));--> statement-breakpoint
CREATE INDEX "idx_fragments_order" ON "eliza"."memories" USING btree (((metadata->>'documentId')),((metadata->>'position')));--> statement-breakpoint
CREATE INDEX "idx_participants_user" ON "eliza"."participants" USING btree ("entityId");--> statement-breakpoint
CREATE INDEX "idx_participants_room" ON "eliza"."participants" USING btree ("roomId");--> statement-breakpoint
CREATE INDEX "idx_relationships_users" ON "eliza"."relationships" USING btree ("sourceEntityId","targetEntityId");
CREATE INDEX "idx_blogs_published" ON "blogs" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "idx_blogs_slug" ON "blogs" USING btree ("slug");

-- ? =========== triggers and functions ===========
alter publication supabase_realtime add table actions;
select create_hypertable('agent_metrics', 'time');

-- new user creation
create function public.handle_new_user()
returns trigger
set search_path = ''
as $$
begin
  insert into public.users (id, full_name, email, timezone)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'email', new.raw_user_meta_data->>'timezone');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created after insert on auth.users
   for each row execute procedure public.handle_new_user();

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
begin
    new.updated_at = now();
    return new;
end;
$$ language plpgsql;
 
-- ? ========== storage =========== 

DO $$
BEGIN
  -- Check if bucket exists, if not create it
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets WHERE id = 'onboarding-context'
  ) THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'onboarding-context',
      'Onboarding Context Files',
      false, -- Not public by default for security
      524288000, -- 500MB in bytes
      ARRAY['application/pdf', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']::text[]
    );
  END IF;
END $$;

CREATE POLICY "Authenticated users can upload files" ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'onboarding-context');

-- Allow all authenticated users to view files
CREATE POLICY 
"Authenticated users can view files" ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'onboarding-context');

-- Allow all authenticated users to delete files
CREATE POLICY "Authenticated users can delete files" ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'onboarding-context');

-- Allow all authenticated users to update files
CREATE POLICY "Authenticated users can update files" ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'onboarding-context')
  WITH CHECK (bucket_id = 'onboarding-context'); 


-- ? ========== RLS ===========
