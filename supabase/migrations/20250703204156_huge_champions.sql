
CREATE TYPE "public"."analytics_card_view_options" AS ENUM('total_count', 'count_with_filters', 'approval_count', 'approval_rate', 'pending_count');--> statement-breakpoint
CREATE TABLE "public"."user_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"analytics_card_view" "analytics_card_view_options"[] DEFAULT '{"total_count","count_with_filters","approval_count"}' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "public"."user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

CREATE TYPE "public"."error_severity" AS ENUM('error', 'warning', 'info');--> statement-breakpoint
CREATE TABLE "public"."agent_errors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"severity" "error_severity" DEFAULT 'error' NOT NULL,
	"data" jsonb NOT NULL,
	"has_seen" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "public"."agent_errors" ADD CONSTRAINT "agent_errors_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

alter
   publication supabase_realtime add table agent_errors;


ALTER TABLE "temp_post_feedback_display" DROP CONSTRAINT "temp_post_feedback_display_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "temp_post_feedback_display" DROP CONSTRAINT "temp_post_feedback_display_character_id_characters_id_fk";
--> statement-breakpoint
ALTER TABLE "post_feedback" DROP CONSTRAINT "post_feedback_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "onboarding" DROP CONSTRAINT "onboarding_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_feedback" DROP CONSTRAINT "agent_feedback_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_feedback" DROP CONSTRAINT "agent_feedback_character_id_characters_id_fk";
--> statement-breakpoint
ALTER TABLE "temp_post_feedback_display" ADD CONSTRAINT "temp_post_feedback_display_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temp_post_feedback_display" ADD CONSTRAINT "temp_post_feedback_display_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_feedback" ADD CONSTRAINT "post_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding" ADD CONSTRAINT "onboarding_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_feedback" ADD CONSTRAINT "agent_feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_feedback" ADD CONSTRAINT "agent_feedback_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;