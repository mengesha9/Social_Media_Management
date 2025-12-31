-- Convert support.status and webhook_events.status from action_status enum to TEXT
-- This aligns the DB with the schema (which defines them as TEXT)
-- Run this in Supabase Studio SQL Editor

BEGIN;

-- Convert support.status from enum to TEXT
ALTER TABLE public.support 
  ALTER COLUMN status TYPE TEXT 
  USING status::TEXT;

-- Convert webhook_events.status from enum to TEXT
ALTER TABLE public.webhook_events 
  ALTER COLUMN status TYPE TEXT 
  USING status::TEXT;

-- Note: We keep action_status enum because actions.status uses it

COMMIT;
