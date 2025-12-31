-- Migration: Rename 'status' enum to 'action_status' to avoid conflicts
-- This prevents drizzle-kit from confusing TEXT columns with the enum
-- Run this in Supabase Studio SQL Editor

BEGIN;

-- Rename the enum type from 'status' to 'action_status'
ALTER TYPE status RENAME TO action_status;

COMMIT;
