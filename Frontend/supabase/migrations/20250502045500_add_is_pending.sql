-- Add isPending column to users table
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_pending" boolean DEFAULT true NOT NULL; 