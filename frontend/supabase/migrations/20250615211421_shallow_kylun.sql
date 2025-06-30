ALTER TABLE "post_feedback" ALTER COLUMN "was_approved" DROP NOT NULL;
CREATE TABLE "temp_post_feedback_display" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "post_feedback_type" NOT NULL,
	"replying_to" text,
	"post" text NOT NULL,
	"display" boolean NOT NULL,
	"thought" text NOT NULL,
	"adjective_examples" text[] NOT NULL,
	"selected_adjective" text NOT NULL,
	"topic" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);

ALTER TABLE "temp_post_feedback_display" ADD CONSTRAINT "temp_post_feedback_display_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
