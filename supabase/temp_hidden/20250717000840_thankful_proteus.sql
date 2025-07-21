CREATE TYPE "public"."billing_intervals" AS ENUM('monthly', 'yearly');--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "billing_interval" "billing_intervals" DEFAULT 'monthly' NOT NULL;