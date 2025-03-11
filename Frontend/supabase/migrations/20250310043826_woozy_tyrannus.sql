CREATE TABLE "agent_runtime_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"start_time" timestamp NOT NULL,
	"end_time" timestamp,
	"status" text DEFAULT 'running' NOT NULL,
	"last_health_check" timestamp NOT NULL,
	"health_check_failures" integer DEFAULT 0 NOT NULL,
	"hours_logged" numeric(10, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP TABLE "agent_daily_usage" CASCADE;--> statement-breakpoint
ALTER TABLE "agent_runtime_sessions" ADD CONSTRAINT "agent_runtime_sessions_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;