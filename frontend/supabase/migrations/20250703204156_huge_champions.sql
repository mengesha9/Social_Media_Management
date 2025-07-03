alter
   publication supabase_realtime add table agent_errors;

CREATE TYPE "public"."analytics_card_view_options" AS ENUM('total_count', 'count_with_filters', 'approval_count', 'approval_rate', 'pending_count');--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"analytics_card_view" "analytics_card_view_options"[] DEFAULT '{"total_count","count_with_filters","approval_count"}' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;