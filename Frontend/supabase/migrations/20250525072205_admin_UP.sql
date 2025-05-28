CREATE TABLE "business_goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_type" text NOT NULL,
	"business_name" text NOT NULL,
	"business_website" text,
	"brand_voice" text NOT NULL,
	"vertical" text NOT NULL,
	"post_length" text NOT NULL,
	"perspective" text NOT NULL,
	"target_audience" text NOT NULL,
	"conversion_funnel" text NOT NULL,
	"product_description" text NOT NULL,
	"audience_information" text NOT NULL,
	"pitch_directions" text NOT NULL,
	"product_explanation" text NOT NULL,
	"agent_focus" text NOT NULL,
	"competitor" text NOT NULL,
	"contact_list" text NOT NULL,
	"inspiration_websites" text[] DEFAULT '{}' NOT NULL,
	"inspiration_accounts" text[] DEFAULT '{}' NOT NULL,
	"inspiration_files" text[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "landing_contact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"company_name" text NOT NULL,
	"job_title" text NOT NULL,
	"note" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onboarding_process" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"agent_id" uuid,
	"business_goals_id" uuid,
	"is_registered" boolean DEFAULT false NOT NULL,
	"is_week_one_complete" boolean DEFAULT false NOT NULL,
	"display_business_interest" boolean DEFAULT false NOT NULL,
	"step" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_email_footer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD CONSTRAINT "onboarding_process_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD CONSTRAINT "onboarding_process_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_process" ADD CONSTRAINT "onboarding_process_business_goals_id_business_goals_id_fk" FOREIGN KEY ("business_goals_id") REFERENCES "public"."business_goals"("id") ON DELETE cascade ON UPDATE no action;