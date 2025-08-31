CREATE TYPE "public"."lead_enrichment_status" AS ENUM('pending', 'enriching', 'enriched', 'failed', 'error');--> statement-breakpoint
CREATE TYPE "public"."lead_source" AS ENUM('like', 'reply', 'quote', 'mention', 'timeline');--> statement-breakpoint
CREATE TABLE "lead_enrichment_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lead_id" uuid NOT NULL,
	"status" "lead_enrichment_status" DEFAULT 'enriching' NOT NULL,
	"progress_data" jsonb,
	"error_details" jsonb,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"twitter_user_id" text NOT NULL,
	"twitter_username" text NOT NULL,
	"source" "lead_source" NOT NULL,
	"enrichment_status" "lead_enrichment_status" DEFAULT 'pending' NOT NULL,
	"profile_data" jsonb,
	"character_id" uuid,
	"enrichment_data" jsonb,
	"enrichment_error" text,
	"enriched_at" timestamp,
	"last_interaction_at" timestamp NOT NULL,
	"last_interaction_type" "lead_source" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lead_enrichment_jobs" ADD CONSTRAINT "lead_enrichment_jobs_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE set null ON UPDATE no action;