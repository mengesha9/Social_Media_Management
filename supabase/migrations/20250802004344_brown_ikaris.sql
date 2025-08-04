ALTER TABLE "email_bounces" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "email_bounces" ALTER COLUMN "bounce_type" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "email_bounces" ALTER COLUMN "bounced_at" SET DATA TYPE timestamp;--> statement-breakpoint
ALTER TABLE "email_bounces" ALTER COLUMN "bounced_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "email_bounces" ALTER COLUMN "bounced_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "email_bounces" ALTER COLUMN "created_at" SET DATA TYPE timestamp;--> statement-breakpoint
ALTER TABLE "email_bounces" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "email_bounces" ALTER COLUMN "created_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "agents"."oauth_tokens" ADD CONSTRAINT "oauth_tokens_credentials_id_credentials_id_fk" FOREIGN KEY ("credentials_id") REFERENCES "agents"."credentials"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."quota_usage" ADD CONSTRAINT "quota_usage_credentials_id_credentials_id_fk" FOREIGN KEY ("credentials_id") REFERENCES "agents"."credentials"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_bounces" DROP COLUMN IF EXISTS "bounce_code";--> statement-breakpoint
ALTER TABLE "email_bounces" DROP COLUMN IF EXISTS "provider";--> statement-breakpoint
ALTER TABLE "email_bounces" DROP COLUMN IF EXISTS "updated_at";--> statement-breakpoint
DROP TYPE IF EXISTS "public"."bounce_type";