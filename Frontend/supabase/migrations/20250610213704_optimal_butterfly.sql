CREATE TYPE "public"."post_feedback_type" AS ENUM('post', 'reply');--> statement-breakpoint
CREATE TABLE "post_feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "post_feedback_type" NOT NULL,
	"replying_to" text,
	"post" text NOT NULL,
	"thought" text NOT NULL,
	"adjective" text NOT NULL,
	"topic" text NOT NULL,
	"style" jsonb NOT NULL,
	"was_approved" boolean NOT NULL,
	"feedback" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "post_feedback" ADD CONSTRAINT "post_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;