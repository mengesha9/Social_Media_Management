-- Add timezone to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'UTC';

-- Create distributed locks table for preventing duplicate email sends
CREATE TABLE IF NOT EXISTS distributed_locks (
  lock_key text PRIMARY KEY,
  acquired_at timestamp NOT NULL DEFAULT now(),
  expires_at timestamp NOT NULL,
  owner text
);

-- Create index for expired locks cleanup
CREATE INDEX idx_distributed_locks_expires_at ON distributed_locks(expires_at);

-- Add email preferences to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_preferences jsonb DEFAULT '{"marketing": true, "retention": true, "weekly_digest": true}'::jsonb;

-- Add unsubscribe token for one-click unsubscribe
ALTER TABLE users ADD COLUMN IF NOT EXISTS unsubscribe_token uuid DEFAULT gen_random_uuid();

-- Create index for unsubscribe lookups
CREATE INDEX idx_users_unsubscribe_token ON users(unsubscribe_token);

-- Create email bounces tracking table
CREATE TABLE IF NOT EXISTS email_bounces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL,
  bounce_type text NOT NULL, -- 'hard', 'soft', 'complaint'
  bounce_reason text,
  bounced_at timestamp NOT NULL DEFAULT now(),
  created_at timestamp NOT NULL DEFAULT now()
);

-- Create index for bounce lookups
CREATE INDEX idx_email_bounces_user_id ON email_bounces(user_id);
CREATE INDEX idx_email_bounces_email ON email_bounces(email);

-- Add composite index for retention email queries
CREATE INDEX IF NOT EXISTS idx_retention_emails_user_type_sent 
ON retention_emails(user_id, email_type, sent_at DESC);

-- Add function to clean up expired locks
CREATE OR REPLACE FUNCTION cleanup_expired_locks()
RETURNS void AS $$
BEGIN
  DELETE FROM distributed_locks WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Schedule cleanup to run every hour
-- Note: This requires pg_cron extension
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- SELECT cron.schedule('cleanup-expired-locks', '0 * * * *', 'SELECT cleanup_expired_locks();');