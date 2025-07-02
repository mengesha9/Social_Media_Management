-- Make user_id nullable in meetings table to allow external participants
-- and drop the foreign key constraint that's causing the sync failures

-- First, drop the foreign key constraint
ALTER TABLE meetings DROP CONSTRAINT IF EXISTS meetings_user_id_fkey;

-- Make user_id column nullable
ALTER TABLE meetings ALTER COLUMN user_id DROP NOT NULL;

-- Add a comment explaining why user_id can be null
COMMENT ON COLUMN meetings.user_id IS 'User ID can be null for external participants not in our fireflies_users table'; 