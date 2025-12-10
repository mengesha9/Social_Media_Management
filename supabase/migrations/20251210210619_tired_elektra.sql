CREATE TYPE "public"."agency_user_roles_enum" AS ENUM('owner', 'admin', 'member', 'viewer');--> statement-breakpoint
ALTER TYPE "public"."agent_type" ADD VALUE 'agency';--> statement-breakpoint
CREATE TABLE "agency_buckets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agency_join_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agency" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"join_code" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agency_user_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"role" "agency_user_roles_enum" DEFAULT 'member' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bucket_to_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"bucket_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "agency_id" uuid;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "agency_bucket_id" uuid;--> statement-breakpoint
ALTER TABLE "agents"."credentials" ADD COLUMN "agency_id" uuid;--> statement-breakpoint
ALTER TABLE "agency_buckets" ADD CONSTRAINT "agency_buckets_agency_id_agency_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agency"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_join_requests" ADD CONSTRAINT "agency_join_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_join_requests" ADD CONSTRAINT "agency_join_requests_agency_id_agency_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agency"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_user_roles" ADD CONSTRAINT "agency_user_roles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_user_roles" ADD CONSTRAINT "agency_user_roles_agency_id_agency_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agency"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bucket_to_users" ADD CONSTRAINT "bucket_to_users_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bucket_to_users" ADD CONSTRAINT "bucket_to_users_bucket_id_agency_buckets_id_fk" FOREIGN KEY ("bucket_id") REFERENCES "public"."agency_buckets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_agency_id_agency_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agency"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_agency_bucket_id_agency_buckets_id_fk" FOREIGN KEY ("agency_bucket_id") REFERENCES "public"."agency_buckets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."credentials" ADD CONSTRAINT "credentials_agency_id_agency_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agency"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- CREATE INDEX "linkedin_post_posted_at_idx" ON "linkedin_post_dump" USING btree ("posted_at" DESC NULLS LAST);--> statement-breakpoint
-- CREATE INDEX "linkedin_post_posted_author_idx" ON "linkedin_post_dump" USING btree ("posted_at" DESC NULLS LAST,"author_id");--> statement-breakpoint
-- CREATE INDEX "image_uploads_agent_id_idx" ON "image_uploads" USING btree ("agent_id");--> statement-breakpoint
-- CREATE INDEX "agent_logs_agent_id_idx" ON "agents"."agent_logs" USING btree ("agent_id");--> statement-breakpoint
-- CREATE INDEX "agent_settings_agent_id_idx" ON "agents"."agent_settings" USING btree ("agent_id");--> statement-breakpoint
-- CREATE INDEX "cache_agent_id_idx" ON "agents"."cache" USING btree ("agent_id");--> statement-breakpoint
-- CREATE INDEX "memories_platform_id_idx" ON "agents"."memories" USING btree ("platform_id");--> statement-breakpoint
-- CREATE INDEX "memories_agent_action_platform_status_idx" ON "agents"."memories" USING btree ("agent_id","action","platform","status");