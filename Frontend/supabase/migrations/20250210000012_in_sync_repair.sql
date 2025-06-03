-- oops
ALTER TABLE "businesses" DROP COLUMN "credentials";

ALTER TABLE "onboarding_process" ADD COLUMN "credentials" jsonb DEFAULT '{"twitterUsername":"","twitterEmail":"","twitterPassword":""}'::jsonb NOT NULL;