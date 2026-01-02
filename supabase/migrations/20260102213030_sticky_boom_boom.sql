CREATE TYPE "public"."status" AS ENUM('rejected', 'pending', 'scheduled', 'approved', 'failed', 'flagged');--> statement-breakpoint
-- CREATE TABLE "document_uploads" (
-- 	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
-- 	"agent_id" uuid,
-- 	"name" text NOT NULL,
-- 	"path" text NOT NULL,
-- 	"parsed_path" text,
-- 	"size" integer NOT NULL,
-- 	"mime_type" text NOT NULL,
-- 	"ai_summary" jsonb,
-- 	"can_use" boolean DEFAULT true NOT NULL,
-- 	"is_parsed" boolean DEFAULT false NOT NULL,
-- 	"parse_error" text,
-- 	"created_at" timestamp DEFAULT now() NOT NULL,
-- 	"updated_at" timestamp DEFAULT now() NOT NULL
-- );
--> statement-breakpoint
CREATE TABLE "flowglad_checkouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"flowglad_checkout_session_id" text NOT NULL,
	"nonce" uuid DEFAULT gen_random_uuid() NOT NULL,
	"checkout_succeeded" boolean DEFAULT false NOT NULL,
	"agent_created" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"agent_id" uuid,
	CONSTRAINT "flowglad_checkouts_flowglad_checkout_session_id_unique" UNIQUE("flowglad_checkout_session_id"),
	CONSTRAINT "flowglad_checkouts_nonce_unique" UNIQUE("nonce")
);
--> statement-breakpoint
CREATE TABLE "tone_analytics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"action_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"tone_label" text NOT NULL,
	"was_selected" boolean NOT NULL,
	"was_published" boolean DEFAULT false NOT NULL,
	"engagement_metrics" jsonb DEFAULT '{}'::jsonb,
	"context_tags" text[] DEFAULT '{}',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tone_presets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"name" text NOT NULL,
	"tone_distribution" jsonb NOT NULL,
	"primary_tone" text NOT NULL,
	"secondary_tone" text NOT NULL,
	"platform_overrides" jsonb DEFAULT '{}'::jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Drop indexes that depend on the status column before changing its type
DROP INDEX IF EXISTS idx_actions_agent_id_status;--> statement-breakpoint
DROP INDEX IF EXISTS idx_actions_status;--> statement-breakpoint
ALTER TABLE "actions" ALTER COLUMN "status" SET DATA TYPE "public"."status" USING "status"::text::"public"."status";--> statement-breakpoint
-- Recreate indexes with the new type
CREATE INDEX idx_actions_agent_id_status ON actions(agent_id, status);--> statement-breakpoint
CREATE INDEX idx_actions_status ON actions(status) WHERE status = 'approved';--> statement-breakpoint
ALTER TABLE "document_uploads" ADD CONSTRAINT "document_uploads_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flowglad_checkouts" ADD CONSTRAINT "flowglad_checkouts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flowglad_checkouts" ADD CONSTRAINT "flowglad_checkouts_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tone_analytics" ADD CONSTRAINT "tone_analytics_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tone_presets" ADD CONSTRAINT "tone_presets_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "document_uploads_agent_id_idx" ON "document_uploads" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "tone_analytics_agent_idx" ON "tone_analytics" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "tone_analytics_tone_idx" ON "tone_analytics" USING btree ("tone_label");--> statement-breakpoint
CREATE INDEX "tone_analytics_created_idx" ON "tone_analytics" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "tone_presets_agent_id_idx" ON "tone_presets" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "tone_presets_active_idx" ON "tone_presets" USING btree ("is_active");--> statement-breakpoint
DROP TYPE "public"."action_status";