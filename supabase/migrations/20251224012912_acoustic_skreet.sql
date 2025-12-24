-- bad practice but im consolidating anyways
CREATE TABLE "agents"."daily_topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid,
	"topics" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agents"."daily_topics" ADD CONSTRAINT "daily_topics_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "agents"."daily_topics" ADD CONSTRAINT "daily_topics_agent_id_unique" UNIQUE("agent_id");

CREATE TYPE "public"."agency_invite_status" AS ENUM('pending', 'accepted', 'expired');--> statement-breakpoint
CREATE TYPE "public"."agency_invite_type" AS ENUM('onboarding_oauth_dashboard', 'onboarding_oauth', 'oauth_dashboard', 'oauth_only', 'onboarding_only');--> statement-breakpoint
ALTER TYPE "public"."action_type" ADD VALUE 'dm';--> statement-breakpoint
CREATE TABLE "video_uploads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid,
	"name" text NOT NULL,
	"path" text NOT NULL,
	"size" integer NOT NULL,
	"mime_type" text NOT NULL,
	"duration" integer,
	"ai_summary" jsonb,
	"can_use" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agency_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"agency_bucket_id" uuid NOT NULL,
	"email" text NOT NULL,
	"platform" "platform" NOT NULL,
	"invite_type" "agency_invite_type" NOT NULL,
	"token" text NOT NULL,
	"status" "agency_invite_status" DEFAULT 'pending' NOT NULL,
	"agent_id" uuid,
	"expires_at" timestamp NOT NULL,
	"created_by" uuid NOT NULL,
	"accepted_at" timestamp,
	"accepted_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agency_invites_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "client_agent_access" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"access_type" text DEFAULT 'read_only' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "linkedin_author_dump" ADD COLUMN "avatar" text;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "proxy_country" text;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "proxy_state" text;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "proxy_city" text;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "proxy_zip" text;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "proxy_location_selected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "video_uploads" ADD CONSTRAINT "video_uploads_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_invites" ADD CONSTRAINT "agency_invites_agency_id_agency_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agency"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_invites" ADD CONSTRAINT "agency_invites_agency_bucket_id_agency_buckets_id_fk" FOREIGN KEY ("agency_bucket_id") REFERENCES "public"."agency_buckets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_invites" ADD CONSTRAINT "agency_invites_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_invites" ADD CONSTRAINT "agency_invites_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_invites" ADD CONSTRAINT "agency_invites_accepted_by_users_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_agent_access" ADD CONSTRAINT "client_agent_access_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_agent_access" ADD CONSTRAINT "client_agent_access_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "video_uploads_agent_id_idx" ON "video_uploads" USING btree ("agent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "agency_invites_token_idx" ON "agency_invites" USING btree ("token");--> statement-breakpoint
CREATE UNIQUE INDEX "client_agent_access_user_agent_idx" ON "client_agent_access" USING btree ("user_id","agent_id");