CREATE TABLE "hot_refresh_tracking" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"instance_id" text NOT NULL,
	"startup_time" timestamp with time zone DEFAULT now() NOT NULL,
	"last_timeline_fetch" timestamp with time zone,
	"last_agent_start" timestamp with time zone,
	"is_hot_refresh" boolean DEFAULT false NOT NULL,
	"consecutive_starts" integer DEFAULT 0 NOT NULL,
	"timeline_fetch_cooldown_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "timeline_pool" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_agent_id" uuid NOT NULL,
	"fetched_by_username" text NOT NULL,
	"timeline_type" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"tweet_data" jsonb NOT NULL,
	"tweet_count" integer DEFAULT 0 NOT NULL,
	"api_calls_used" integer DEFAULT 1 NOT NULL,
	"rate_limit" jsonb,
	"shared_with_agents" jsonb DEFAULT '[]'::jsonb,
	"share_count" integer DEFAULT 0 NOT NULL,
	"is_stale" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "timeline_pool" ADD CONSTRAINT "timeline_pool_source_agent_id_agents_id_fk" FOREIGN KEY ("source_agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hot_refresh_instance_id_idx" ON "hot_refresh_tracking" USING btree ("instance_id");--> statement-breakpoint
CREATE INDEX "hot_refresh_startup_time_idx" ON "hot_refresh_tracking" USING btree ("startup_time");--> statement-breakpoint
CREATE INDEX "hot_refresh_cooldown_idx" ON "hot_refresh_tracking" USING btree ("timeline_fetch_cooldown_until");--> statement-breakpoint
CREATE INDEX "timeline_pool_source_agent_idx" ON "timeline_pool" USING btree ("source_agent_id");--> statement-breakpoint
CREATE INDEX "timeline_pool_timeline_type_idx" ON "timeline_pool" USING btree ("timeline_type");--> statement-breakpoint
CREATE INDEX "timeline_pool_fetched_at_idx" ON "timeline_pool" USING btree ("fetched_at");--> statement-breakpoint
CREATE INDEX "timeline_pool_expires_at_idx" ON "timeline_pool" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "timeline_pool_is_stale_idx" ON "timeline_pool" USING btree ("is_stale");