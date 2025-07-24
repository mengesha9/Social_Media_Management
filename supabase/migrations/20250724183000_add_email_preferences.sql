-- Add email preferences to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS email_preferences jsonb DEFAULT '{"retention": true, "marketing": true, "weekly_digest": true, "product_updates": true, "first_action": true}'::jsonb;

-- Add unsubscribe token for email links (check if column exists and its type)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name='users' AND column_name='unsubscribe_token') THEN
        ALTER TABLE users ADD COLUMN unsubscribe_token uuid;
    END IF;
END $$;

-- Generate unsubscribe tokens for existing users
UPDATE users
SET unsubscribe_token = gen_random_uuid()
WHERE unsubscribe_token IS NULL;

-- Make unsubscribe_token unique but nullable for new users (if constraint doesn't exist)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE constraint_name = 'users_unsubscribe_token_unique') THEN
        ALTER TABLE users ADD CONSTRAINT users_unsubscribe_token_unique UNIQUE (unsubscribe_token);
    END IF;
END $$;