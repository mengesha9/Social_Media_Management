CREATE TYPE "public"."agent_feedback_category" AS ENUM('style', 'topics', 'tone', 'content', 'knowledge', 'personality');--> statement-breakpoint
CREATE TYPE "public"."agent_feedback_severity" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TABLE "agent_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"character_id" uuid NOT NULL,
	"user_feedback" text NOT NULL,
	"refined_instructions" text NOT NULL,
	"category" "agent_feedback_category" NOT NULL,
	"severity" "agent_feedback_severity" NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_feedback" ADD CONSTRAINT "agent_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_feedback" ADD CONSTRAINT "agent_feedback_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE no action ON UPDATE no action;