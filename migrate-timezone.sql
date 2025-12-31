-- Migration: Move timezone from users to user_metadata
-- Run this in Supabase Studio SQL Editor

BEGIN;

-- 0) Ensure target column exists
ALTER TABLE public.user_metadata
ADD COLUMN IF NOT EXISTS timezone TEXT;

-- 1) Ensure user_metadata rows exist for every user
INSERT INTO public.user_metadata (user_id)
SELECT u.id
FROM public.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_metadata m WHERE m.user_id = u.id
);

-- 2) Migrate timezone values (prefer existing metadata if set; otherwise take users.timezone)
UPDATE public.user_metadata m
SET timezone = COALESCE(m.timezone, u.timezone)
FROM public.users u
WHERE m.user_id = u.id
  AND u.timezone IS NOT NULL;

-- 3) Drop the old column once data is copied
ALTER TABLE public.users DROP COLUMN IF EXISTS timezone;

COMMIT;
