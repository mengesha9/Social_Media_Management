CREATE TABLE IF NOT EXISTS "twitter_user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"twitter_id" text NOT NULL,
	"username" text NOT NULL,
	"name" text,
	"profile_image_url" text,
	"full_data" jsonb
);
