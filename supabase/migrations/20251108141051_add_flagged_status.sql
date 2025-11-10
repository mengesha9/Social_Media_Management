-- Add new flagged status to actions status enum
ALTER TYPE "public"."status" ADD VALUE IF NOT EXISTS 'flagged';

-- Add flag metadata columns to actions table
ALTER TABLE "public"."actions"
  ADD COLUMN IF NOT EXISTS "flagged_by" uuid REFERENCES "public"."users"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "flagged_at" timestamp without time zone,
  ADD COLUMN IF NOT EXISTS "flag_reason" text;

