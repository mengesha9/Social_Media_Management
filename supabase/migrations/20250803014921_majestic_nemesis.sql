CREATE TYPE "public"."scheduled_post_status" AS ENUM('pending', 'executing', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TABLE "scheduled_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"client" "agent_client" NOT NULL,
	"action_type" "action_type" NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"status" "scheduled_post_status" DEFAULT 'pending' NOT NULL,
	"frequency_config" jsonb NOT NULL,
	"last_executed_at" timestamp with time zone,
	"next_scheduled_at" timestamp with time zone,
	"execution_count" integer DEFAULT 0 NOT NULL,
	"max_executions" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "scheduled_posts" ADD CONSTRAINT "scheduled_posts_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;