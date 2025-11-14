DO $$ BEGIN
  ALTER TYPE "public"."follow_policy" ADD VALUE IF NOT EXISTS 'non_reciprocators_only';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "public"."follow_policy" ADD VALUE IF NOT EXISTS 'retain_whitelist_only';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

