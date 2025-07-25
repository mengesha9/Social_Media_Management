-- 1. Create the new enum type for dismissal preferences, if it doesn't already exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'dismissal_preference') THEN
    CREATE TYPE dismissal_preference AS ENUM (
      'never_again',
      'remind_later',
      'active'
    );
  END IF;
END
$$;

-- 2. Drop the old columns that are no longer in use
ALTER TABLE slack_connect_invitations
  DROP COLUMN IF EXISTS slack_user_id,
  DROP COLUMN IF EXISTS invitation_type;

-- 3. (Optional) Drop the now-unused invitation_type enum
DROP TYPE IF EXISTS invitation_type;

-- 4. Add the new dismissal_preference column with a default of 'active'
ALTER TABLE slack_connect_invitations
  ADD COLUMN IF NOT EXISTS dismissal_preference dismissal_preference
    NOT NULL DEFAULT 'active';
