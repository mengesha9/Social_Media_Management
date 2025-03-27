CREATE TABLE
	"agent_top_tweets" (
		"id" uuid PRIMARY KEY DEFAULT gen_random_uuid () NOT NULL,
		"agent_id" uuid NOT NULL,
		"tweet" text NOT NULL,
		"likes_count" integer DEFAULT 0 NOT NULL,
		"replies_count" integer DEFAULT 0 NOT NULL,
		"reposts_count" integer DEFAULT 0 NOT NULL,
		"posted_at" timestamp NOT NULL,
		"created_at" timestamp DEFAULT now () NOT NULL,
		"tweet_url" text NOT NULL
	);

--> statement-breakpoint
ALTER TABLE "agent_top_tweets" ADD CONSTRAINT "agent_top_tweets_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data" ("id") ON DELETE cascade ON UPDATE no action;