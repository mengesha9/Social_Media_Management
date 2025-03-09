CREATE TABLE "agent_daily_usage" (
	"time" TIMESTAMPTZ NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"subscription_id" uuid NOT NULL,
	"hours_used" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_daily_usage" ADD CONSTRAINT "agent_daily_usage_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_daily_usage" ADD CONSTRAINT "agent_daily_usage_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_daily_usage" ADD CONSTRAINT "agent_daily_usage_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE no action;

select create_hypertable('agent_daily_usage', 'time');
