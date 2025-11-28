ALTER TYPE "public"."follow_policy" ADD VALUE 'non_reciprocators_only' BEFORE 'keep_mutual_engagers';--> statement-breakpoint
ALTER TYPE "public"."follow_policy" ADD VALUE 'retain_whitelist_only' BEFORE 'never_unfollow';--> statement-breakpoint
CREATE TABLE "agents"."cadence_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"platform" "agent_client" NOT NULL,
	"snapshot" jsonb NOT NULL,
	"data_window_start" timestamp NOT NULL,
	"data_window_end" timestamp NOT NULL,
	"sample_size" integer DEFAULT 0 NOT NULL,
	"confidence_score" real DEFAULT 0 NOT NULL,
	"source" text DEFAULT 'memories' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cadence_snapshots_agent_platform_idx" UNIQUE("agent_id","platform")
);
--> statement-breakpoint
ALTER TABLE "agents"."cadence_snapshots" ADD CONSTRAINT "cadence_snapshots_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cadence_snapshots_platform_idx" ON "agents"."cadence_snapshots" USING btree ("platform");