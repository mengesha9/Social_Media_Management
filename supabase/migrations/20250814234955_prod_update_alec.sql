-- Create types only if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'assignment_status') THEN
        CREATE TYPE "public"."assignment_status" AS ENUM('pending', 'assigned', 'dismissed');
    END IF;
END$$;
--> statement-breakpoint
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'assignment_type') THEN
        CREATE TYPE "public"."assignment_type" AS ENUM('auto', 'manual');
    END IF;
END$$;
--> statement-breakpoint
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'contact_type') THEN
        CREATE TYPE "public"."contact_type" AS ENUM('crm', 'user', 'inbound');
    END IF;
END$$;
--> statement-breakpoint
-- Add new columns and constraints to existing meeting_assignments table
DO $$ 
BEGIN
    -- Add contact_id column if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'meeting_assignments' 
                   AND column_name = 'contact_id') THEN
        ALTER TABLE "meeting_assignments" ADD COLUMN "contact_id" uuid;
    END IF;
    
    -- Add unique constraints if they don't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_user_unique') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_user_unique" UNIQUE("meeting_id","user_id");
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_contact_unique') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_contact_unique" UNIQUE("meeting_id","contact_id");
    END IF;
END$$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "contact_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"primary_contact_type" "contact_type" NOT NULL,
	"primary_contact_id" uuid NOT NULL,
	"linked_contact_type" "contact_type" NOT NULL,
	"linked_contact_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"created_by" uuid NOT NULL,
	"notes" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "unique_contact_link" UNIQUE("primary_contact_type","primary_contact_id","linked_contact_type","linked_contact_id")
);
--> statement-breakpoint
-- Add foreign key constraints only if they don't exist
DO $$ 
BEGIN
    -- Note: meeting_id, user_id, assigned_by, and reviewed_by FK constraints already exist from previous migration
    -- Only add the new contact_id constraint
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_assignments_contact_id_crm_contacts_id_fk') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_contact_id_crm_contacts_id_fk" 
        FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
END$$;--> statement-breakpoint
-- Add foreign key constraint for contact_links only if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'contact_links' 
                   AND constraint_name = 'contact_links_created_by_users_id_fk') THEN
        ALTER TABLE "contact_links" ADD CONSTRAINT "contact_links_created_by_users_id_fk" 
        FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
    END IF;
END$$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_meeting_id_idx" ON "meeting_assignments" USING btree ("meeting_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_user_id_idx" ON "meeting_assignments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_contact_id_idx" ON "meeting_assignments" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_status_idx" ON "meeting_assignments" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_created_at_idx" ON "meeting_assignments" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_primary_idx" ON "contact_links" USING btree ("primary_contact_type","primary_contact_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_linked_idx" ON "contact_links" USING btree ("linked_contact_type","linked_contact_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_created_by_idx" ON "contact_links" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_created_at_idx" ON "contact_links" USING btree ("created_at");


CREATE TABLE "community_engagements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"engaging_agent_id" uuid NOT NULL,
	"engagement_type" text DEFAULT 'like' NOT NULL,
	"scheduled" boolean DEFAULT false NOT NULL,
	"scheduled_for" timestamp,
	"completed" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp,
	"error" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "community_engagements_unique" UNIQUE("post_id","engaging_agent_id","engagement_type")
);
--> statement-breakpoint
CREATE TABLE "community_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"platform_post_id" text NOT NULL,
	"post_content" text,
	"post_created_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "community_posts_unique" UNIQUE("platform","platform_post_id")
);
--> statement-breakpoint
ALTER TABLE "community_engagements" ADD CONSTRAINT "community_engagements_post_id_community_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_engagements" ADD CONSTRAINT "community_engagements_engaging_agent_id_agents_id_fk" FOREIGN KEY ("engaging_agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "community_engagements_post_id_idx" ON "community_engagements" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "community_engagements_agent_id_idx" ON "community_engagements" USING btree ("engaging_agent_id");--> statement-breakpoint
CREATE INDEX "community_engagements_scheduled_idx" ON "community_engagements" USING btree ("scheduled","scheduled_for");--> statement-breakpoint
CREATE INDEX "community_engagements_completed_idx" ON "community_engagements" USING btree ("completed");--> statement-breakpoint
CREATE INDEX "community_posts_agent_id_idx" ON "community_posts" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "community_posts_user_id_idx" ON "community_posts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "community_posts_platform_idx" ON "community_posts" USING btree ("platform");--> statement-breakpoint
CREATE INDEX "community_posts_created_at_idx" ON "community_posts" USING btree ("created_at");


-- Add enum values only if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'churned_customer' AND enumtypid = 'public.lifecycle_stage'::regtype) THEN
        ALTER TYPE "public"."lifecycle_stage" ADD VALUE 'churned_customer';
    END IF;
END $$;--> statement-breakpoint
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'paused_customer' AND enumtypid = 'public.lifecycle_stage'::regtype) THEN
        ALTER TYPE "public"."lifecycle_stage" ADD VALUE 'paused_customer';
    END IF;
END $$;
