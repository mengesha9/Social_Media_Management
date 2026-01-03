CREATE TABLE "global_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"description" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "global_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "agents"."agent_quiet_hours_state" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"was_auto_stopped" boolean DEFAULT false NOT NULL,
	"status_before_quiet_hours" text,
	"auto_stopped_at" timestamp,
	"last_quiet_hours_start" timestamp,
	"last_quiet_hours_end" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agent_quiet_hours_state_agent_id_unique" UNIQUE("agent_id")
);
--> statement-breakpoint
ALTER TABLE "user_metadata" ADD COLUMN "quiet_hours_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_metadata" ADD COLUMN "quiet_hours_start" text DEFAULT '02:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_metadata" ADD COLUMN "quiet_hours_end" text DEFAULT '05:00' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_metadata" ADD COLUMN "quiet_hours_inherit_global" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_metadata" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "agents"."agent_quiet_hours_state" ADD CONSTRAINT "agent_quiet_hours_state_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;