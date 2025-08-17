-- Add enum values only if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'churned_customer' AND enumtypid = 'public.lifecycle_stage'::regtype) THEN
        ALTER TYPE "public"."lifecycle_stage" ADD VALUE 'churned_customer';
    END IF;
END $$;--> statement-breakpoint
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'paused_customer' AND enumtypid = 'public.lifecycle_stage'::regtype) THEN
        ALTER TYPE "public"."lifecycle_stage" ADD VALUE 'paused_customer';
    END IF;
END $$;

ALTER TABLE "users" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;