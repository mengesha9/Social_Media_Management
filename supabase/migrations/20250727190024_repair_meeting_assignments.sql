-- Repair migration to ensure meeting_assignments and related objects exist
-- This handles the case where migrations were marked as applied but objects don't exist

-- Create types if they don't exist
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

-- Create meeting_assignments table if it doesn't exist
CREATE TABLE IF NOT EXISTS "meeting_assignments" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "meeting_id" uuid NOT NULL,
    "user_id" uuid,
    "status" "assignment_status" DEFAULT 'pending' NOT NULL,
    "assignment_type" "assignment_type",
    "candidate_emails" text[],
    "assigned_at" timestamp,
    "assigned_by" uuid,
    "reviewed_at" timestamp,
    "reviewed_by" uuid,
    "notes" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint

-- Add contact_id column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'meeting_assignments' 
                   AND column_name = 'contact_id') THEN
        ALTER TABLE "meeting_assignments" ADD COLUMN "contact_id" uuid;
    END IF;
END$$;
--> statement-breakpoint

-- Add foreign key constraints if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_assignments_meeting_id_meetings_id_fk') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_meeting_id_meetings_id_fk" 
            FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_assignments_user_id_users_id_fk') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_user_id_users_id_fk" 
            FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_assignments_assigned_by_users_id_fk') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_assigned_by_users_id_fk" 
            FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_assignments_reviewed_by_users_id_fk') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_reviewed_by_users_id_fk" 
            FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE table_name = 'meeting_assignments' 
                   AND constraint_name = 'meeting_assignments_contact_id_crm_contacts_id_fk') THEN
        ALTER TABLE "meeting_assignments" ADD CONSTRAINT "meeting_assignments_contact_id_crm_contacts_id_fk" 
            FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
END$$;
--> statement-breakpoint

-- Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS "meeting_assignments_meeting_id_idx" ON "meeting_assignments" USING btree ("meeting_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_user_id_idx" ON "meeting_assignments" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_contact_id_idx" ON "meeting_assignments" USING btree ("contact_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_status_idx" ON "meeting_assignments" USING btree ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meeting_assignments_created_at_idx" ON "meeting_assignments" USING btree ("created_at");
--> statement-breakpoint

-- Add unique constraints if they don't exist
DO $$ 
BEGIN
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

-- Create contact_links table if it doesn't exist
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

-- Add foreign key for contact_links if it doesn't exist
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

-- Create indexes for contact_links if they don't exist
CREATE INDEX IF NOT EXISTS "contact_links_primary_idx" ON "contact_links" USING btree ("primary_contact_type","primary_contact_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_linked_idx" ON "contact_links" USING btree ("linked_contact_type","linked_contact_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_created_by_idx" ON "contact_links" USING btree ("created_by");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_links_created_at_idx" ON "contact_links" USING btree ("created_at");
--> statement-breakpoint

-- Add lifecycle_stage enum values if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'churned_customer' AND enumtypid = 'public.lifecycle_stage'::regtype) THEN
        ALTER TYPE "public"."lifecycle_stage" ADD VALUE 'churned_customer';
    END IF;
END $$;
--> statement-breakpoint

DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'paused_customer' AND enumtypid = 'public.lifecycle_stage'::regtype) THEN
        ALTER TYPE "public"."lifecycle_stage" ADD VALUE 'paused_customer';
    END IF;
END $$;