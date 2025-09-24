CREATE TYPE "public"."brand_audit_platform" AS ENUM('linkedin', 'twitter');--> statement-breakpoint
CREATE TYPE "public"."brand_audit_status" AS ENUM('pending', 'scraping', 'analyzing', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "brand_audit_analytics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"audit_id" uuid NOT NULL,
	"viewed_results" timestamp,
	"clicked_cta" timestamp,
	"booked_demo" timestamp,
	"time_spent_seconds" integer,
	"share_clicked" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brand_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform" "brand_audit_platform" NOT NULL,
	"profile_url" text NOT NULL,
	"email" text,
	"status" "brand_audit_status" DEFAULT 'pending' NOT NULL,
	"error" text,
	"profile_data" jsonb,
	"posts_data" jsonb,
	"analysis_results" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp,
	"scraping_job_id" text
);
--> statement-breakpoint
ALTER TABLE "brand_audit_analytics" ADD CONSTRAINT "brand_audit_analytics_audit_id_brand_audits_id_fk" FOREIGN KEY ("audit_id") REFERENCES "public"."brand_audits"("id") ON DELETE no action ON UPDATE no action;