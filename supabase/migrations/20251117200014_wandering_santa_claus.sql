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
ALTER TABLE "characters" ADD COLUMN "preferred_tones" jsonb DEFAULT '["professional","conversational","educational"]'::jsonb;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "tone_weights" jsonb DEFAULT '{"professional":30,"conversational":30,"educational":20,"inspirational":10,"playful":5,"philosophical":3,"tactical":2}'::jsonb;--> statement-breakpoint
ALTER TABLE "tone_analytics" ADD CONSTRAINT "tone_analytics_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tone_presets" ADD CONSTRAINT "tone_presets_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tone_analytics_agent_idx" ON "tone_analytics" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "tone_analytics_tone_idx" ON "tone_analytics" USING btree ("tone_label");--> statement-breakpoint
CREATE INDEX "tone_analytics_created_idx" ON "tone_analytics" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "tone_presets_agent_id_idx" ON "tone_presets" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "tone_presets_active_idx" ON "tone_presets" USING btree ("is_active");