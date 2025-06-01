CREATE TABLE "agent_tweet_data_dump" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"user_name" text,
	"author_id" text,
	"type" text,
	"tweet_created_at" timestamp,
	"tweet_id" text NOT NULL,
	"tweet_data" jsonb NOT NULL,
	"scraped_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "onboarding_process" ALTER COLUMN "credentials" SET DEFAULT '{"twitterUsername":"","twitterEmail":"","twitterPassword":""}'::jsonb;--> statement-breakpoint
ALTER TABLE "agent_tweet_data_dump" ADD CONSTRAINT "agent_tweet_data_dump_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;