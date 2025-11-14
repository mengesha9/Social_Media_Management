DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_feedback_type') THEN
    CREATE TYPE "public"."review_feedback_type" AS ENUM('comment', 'approved', 'rejected');
  END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_link_status') THEN
    CREATE TYPE "public"."review_link_status" AS ENUM('active', 'revoked', 'expired', 'completed');
  END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
  -- Add enum value if not already present
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'status' AND e.enumlabel = 'flagged'
  ) THEN
    ALTER TYPE "public"."status" ADD VALUE 'flagged';
  END IF;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "follow_similar_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"platform" text DEFAULT 'twitter' NOT NULL,
	"target_account_id" text NOT NULL,
	"target_username" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "email_preferences" SET DEFAULT '{"retention":true,"marketing":true,"weekly_digest":true,"product_updates":true,"first_action":true,"reauth_notifications":true}'::jsonb;--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'actions' AND column_name = 'flagged_by'
  ) THEN
    ALTER TABLE "actions" ADD COLUMN "flagged_by" uuid;
  END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'actions' AND column_name = 'flagged_at'
  ) THEN
    ALTER TABLE "actions" ADD COLUMN "flagged_at" timestamp;
  END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'actions' AND column_name = 'flag_reason'
  ) THEN
    ALTER TABLE "actions" ADD COLUMN "flag_reason" text;
  END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'follow_similar_accounts_agent_id_agents_id_fk') THEN
    ALTER TABLE "follow_similar_accounts" ADD CONSTRAINT "follow_similar_accounts_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "follow_similar_accounts_agent_platform_account_idx" ON "follow_similar_accounts" USING btree ("agent_id","platform","target_account_id");--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'actions_flagged_by_users_id_fk') THEN
    ALTER TABLE "actions" ADD CONSTRAINT "actions_flagged_by_users_id_fk" FOREIGN KEY ("flagged_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  END IF;
END $$;