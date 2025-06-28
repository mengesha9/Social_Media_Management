-- Create lifecycle stage enum
CREATE TYPE "public"."lifecycle_stage" AS ENUM(
  'subscriber',
  'lead',
  'marketingqualifiedlead',
  'salesqualifiedlead',
  'opportunity',
  'customer',
  'evangelist',
  'other'
);

-- Create activity type enum
CREATE TYPE "public"."activity_type" AS ENUM(
  'note',
  'call',
  'email',
  'meeting',
  'task'
);

-- Create sync status enum
CREATE TYPE "public"."sync_status" AS ENUM(
  'pending',
  'in_progress',
  'completed',
  'failed'
);

-- Create CRM companies table
CREATE TABLE IF NOT EXISTS "crm_companies" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "hubspot_id" text UNIQUE,
  "name" text NOT NULL,
  "domain" text,
  "industry" text,
  "employee_count" integer,
  "description" text,
  "website" text,
  "phone" text,
  "address" text,
  "city" text,
  "state" text,
  "country" text,
  "postal_code" text,
  "hubspot_created_at" timestamp,
  "hubspot_updated_at" timestamp,
  "last_synced_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create CRM contacts table
CREATE TABLE IF NOT EXISTS "crm_contacts" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "hubspot_id" text UNIQUE,
  "email" text NOT NULL,
  "first_name" text,
  "last_name" text,
  "phone" text,
  "job_title" text,
  "lifecycle_stage" "lifecycle_stage" DEFAULT 'lead',
  "lead_source" text,
  "company_id" uuid REFERENCES "crm_companies"("id"),
  "hubspot_score" integer,
  "first_conversion_date" timestamp,
  "close_date" timestamp,
  "deal_amount" integer,
  "website" text,
  "linkedin_url" text,
  "twitter_url" text,
  "address" text,
  "city" text,
  "state" text,
  "country" text,
  "postal_code" text,
  "custom_properties" jsonb,
  "hubspot_created_at" timestamp,
  "hubspot_updated_at" timestamp,
  "last_synced_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create CRM activities table
CREATE TABLE IF NOT EXISTS "crm_activities" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "hubspot_id" text UNIQUE,
  "contact_id" uuid NOT NULL REFERENCES "crm_contacts"("id"),
  "company_id" uuid REFERENCES "crm_companies"("id"),
  "type" "activity_type" NOT NULL,
  "subject" text,
  "body" text,
  "outcome" text,
  "scheduled_at" timestamp,
  "completed_at" timestamp,
  "due_date" timestamp,
  "duration_minutes" integer,
  "call_direction" text,
  "email_direction" text,
  "owner_user_id" text,
  "owner_email" text,
  "hubspot_created_at" timestamp,
  "hubspot_updated_at" timestamp,
  "last_synced_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create CRM sync logs table
CREATE TABLE IF NOT EXISTS "crm_sync_logs" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "sync_type" text NOT NULL,
  "status" "sync_status" NOT NULL DEFAULT 'pending',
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
  "error_details" jsonb,
  "started_at" timestamp,
  "completed_at" timestamp,
  "duration_seconds" integer,
  "last_hubspot_modified_date" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_email" ON "crm_contacts" ("email");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_hubspot_id" ON "crm_contacts" ("hubspot_id");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_lifecycle_stage" ON "crm_contacts" ("lifecycle_stage");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_lead_source" ON "crm_contacts" ("lead_source");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_company_id" ON "crm_contacts" ("company_id");
CREATE INDEX IF NOT EXISTS "idx_crm_contacts_last_synced_at" ON "crm_contacts" ("last_synced_at");

CREATE INDEX IF NOT EXISTS "idx_crm_companies_hubspot_id" ON "crm_companies" ("hubspot_id");
CREATE INDEX IF NOT EXISTS "idx_crm_companies_domain" ON "crm_companies" ("domain");
CREATE INDEX IF NOT EXISTS "idx_crm_companies_last_synced_at" ON "crm_companies" ("last_synced_at");

CREATE INDEX IF NOT EXISTS "idx_crm_activities_contact_id" ON "crm_activities" ("contact_id");
CREATE INDEX IF NOT EXISTS "idx_crm_activities_company_id" ON "crm_activities" ("company_id");
CREATE INDEX IF NOT EXISTS "idx_crm_activities_hubspot_id" ON "crm_activities" ("hubspot_id");
CREATE INDEX IF NOT EXISTS "idx_crm_activities_type" ON "crm_activities" ("type");
CREATE INDEX IF NOT EXISTS "idx_crm_activities_due_date" ON "crm_activities" ("due_date");

CREATE INDEX IF NOT EXISTS "idx_crm_sync_logs_status" ON "crm_sync_logs" ("status");
CREATE INDEX IF NOT EXISTS "idx_crm_sync_logs_created_at" ON "crm_sync_logs" ("created_at");
CREATE INDEX IF NOT EXISTS "idx_crm_sync_logs_completed_at" ON "crm_sync_logs" ("completed_at");

-- Enable RLS on CRM tables
ALTER TABLE "crm_companies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_activities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_sync_logs" ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (basic read-only for authenticated users)
-- You may want to adjust these based on your specific access requirements

CREATE POLICY "crm_companies_read" ON "crm_companies"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "crm_contacts_read" ON "crm_contacts"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "crm_activities_read" ON "crm_activities"
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "crm_sync_logs_read" ON "crm_sync_logs"
FOR SELECT TO authenticated
USING (true);

-- Create policies for service role (for backend operations)
CREATE POLICY "crm_companies_service_all" ON "crm_companies"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "crm_contacts_service_all" ON "crm_contacts"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "crm_activities_service_all" ON "crm_activities"
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "crm_sync_logs_service_all" ON "crm_sync_logs"
FOR ALL TO service_role
USING (true)
WITH CHECK (true); 