-- Create booking_status enum for Cal.com bookings (only if it doesn't exist)
DO $$ BEGIN
    CREATE TYPE "public"."booking_status" AS ENUM('created', 'confirmed', 'canceled', 'rejected', 'rescheduled', 'completed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create cal_bookings table
CREATE TABLE IF NOT EXISTS "cal_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cal_booking_id" text NOT NULL,
	"cal_event_type_id" text,
	"cal_user_id" text,
	"contact_id" uuid,
	"contact_email" text NOT NULL,
	"hubspot_contact_id" text,
	"title" text NOT NULL,
	"description" text,
	"status" "booking_status" DEFAULT 'created' NOT NULL,
	"start_time" timestamp NOT NULL,
	"end_time" timestamp NOT NULL,
	"duration" text,
	"time_zone" text,
	"attendee_name" text,
	"attendee_email" text NOT NULL,
	"attendee_phone" text,
	"attendee_time_zone" text,
	"location" text,
	"meeting_url" text,
	"cal_metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"canceled_at" timestamp,
	"rescheduled_at" timestamp,
	"completed_at" timestamp,
	CONSTRAINT "cal_bookings_cal_booking_id_unique" UNIQUE("cal_booking_id")
);

-- Create cal_webhook_logs table
CREATE TABLE IF NOT EXISTS "cal_webhook_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"webhook_id" text,
	"event_type" text NOT NULL,
	"booking_id" text,
	"payload" jsonb NOT NULL,
	"processed_successfully" text DEFAULT 'pending',
	"error_message" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);

-- Add foreign key constraint for cal_bookings to crm_contacts (only if it doesn't exist)
DO $$ BEGIN
 ALTER TABLE "cal_bookings" ADD CONSTRAINT "cal_bookings_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- Create indexes for better performance (only if they don't exist)
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_contact_id" ON "cal_bookings" ("contact_id");
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_hubspot_contact_id" ON "cal_bookings" ("hubspot_contact_id");
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_status" ON "cal_bookings" ("status");
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_start_time" ON "cal_bookings" ("start_time");
CREATE INDEX IF NOT EXISTS "idx_cal_bookings_attendee_email" ON "cal_bookings" ("attendee_email");
CREATE INDEX IF NOT EXISTS "idx_cal_webhook_logs_event_type" ON "cal_webhook_logs" ("event_type");
CREATE INDEX IF NOT EXISTS "idx_cal_webhook_logs_booking_id" ON "cal_webhook_logs" ("booking_id"); 