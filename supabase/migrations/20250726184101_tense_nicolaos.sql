CREATE TABLE "daily_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"report_date" timestamp NOT NULL,
	"cultural_report" text NOT NULL,
	"feed_report" text NOT NULL,
	"sentiment_report" text NOT NULL,
	"selected_tweet_ids" jsonb NOT NULL,
	"total_tweets_analyzed" integer NOT NULL,
	"generation_duration_ms" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add indexes for better query performance
CREATE INDEX "idx_daily_reports_agent_date" ON "daily_reports" ("agent_id", "report_date" DESC);

-- Add unique constraint to prevent duplicate daily reports
CREATE UNIQUE INDEX "idx_daily_reports_unique_daily" ON "daily_reports" ("agent_id", DATE("report_date"));
