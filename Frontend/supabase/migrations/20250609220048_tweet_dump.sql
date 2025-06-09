CREATE TABLE "tweet_dump" (
	"id" text PRIMARY KEY NOT NULL,
	"posted_at" timestamp NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"media" jsonb,
	"bookmark_count" integer,
	"like_count" integer,
	"quote_count" integer,
	"reply_count" integer,
	"retweet_count" integer,
	"view_count" integer,
	"author_id" text NOT NULL,
	"url" text NOT NULL,
	"quoted_tweet_id" text,
	"full_text" text DEFAULT '' NOT NULL
);
ALTER TABLE "tweet_dump" ADD CONSTRAINT "tweet_dump_id_author_id_unique" UNIQUE("id","author_id");
CREATE INDEX "tweet_dump_author_id_idx" ON "tweet_dump" USING btree ("author_id");
DROP TABLE "agent_tweet_data_dump" CASCADE;