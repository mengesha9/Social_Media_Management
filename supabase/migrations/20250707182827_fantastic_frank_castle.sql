CREATE TABLE "agents"."credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"data" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "linkedin_credentials" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "twitter_credentials" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "linkedin_credentials" CASCADE;--> statement-breakpoint
DROP TABLE "twitter_credentials" CASCADE;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "credentials_id" uuid;--> statement-breakpoint
ALTER TABLE "agents"."credentials" ADD CONSTRAINT "credentials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_credentials_id_credentials_id_fk" FOREIGN KEY ("credentials_id") REFERENCES "agents"."credentials"("id") ON DELETE cascade ON UPDATE no action;