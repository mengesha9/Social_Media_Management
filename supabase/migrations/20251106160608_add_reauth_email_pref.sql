ALTER TABLE "users"
ALTER COLUMN "email_preferences" SET DEFAULT '{"retention": true, "marketing": true, "weekly_digest": true, "product_updates": true, "first_action": true, "reauth_notifications": true}'::jsonb;

UPDATE "users"
SET "email_preferences" = COALESCE("email_preferences", '{}'::jsonb) || '{"reauth_notifications": true}'::jsonb
WHERE ("email_preferences"->>'reauth_notifications') IS NULL;

