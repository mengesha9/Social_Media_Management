CREATE TABLE "characters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"adjectives" text[] NOT NULL,
	"bio" text[] NOT NULL,
	"knowledge" text[] NOT NULL,
	"lore" text[] NOT NULL,
	"general_style" text[] NOT NULL,
	"chat_style" text[] NOT NULL,
	"post_style" text[] NOT NULL,
	"topics" text[] NOT NULL,
	"post_examples" text[] NOT NULL,
	"plugins" text[] DEFAULT '{}'::text[] NOT NULL,
	"system_prompt" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_auth" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"twitter" jsonb
);
--> statement-breakpoint
CREATE TABLE "agent_background_data" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"linked_in" text,
	"website" text
);
--> statement-breakpoint
CREATE TABLE "agent_behavior_limits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"requires_post_and_reply_approval" boolean DEFAULT true NOT NULL,
	"twitter" jsonb
);
--> statement-breakpoint
CREATE TABLE "agent_data" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"clients" text[] NOT NULL,
	"model_provider" text NOT NULL,
	"voice_model" text NOT NULL,
	"character_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_auth" ADD CONSTRAINT "agent_auth_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_background_data" ADD CONSTRAINT "agent_background_data_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_behavior_limits" ADD CONSTRAINT "agent_behavior_limits_agent_id_agent_data_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agent_data"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_data" ADD CONSTRAINT "agent_data_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_data" ADD CONSTRAINT "agent_data_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;