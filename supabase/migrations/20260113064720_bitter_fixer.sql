CREATE TABLE "agents"."agent_sms_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"phone_numbers" text[] DEFAULT '{}' NOT NULL,
	"notify_post" boolean DEFAULT true,
	"notify_reply" boolean DEFAULT true,
	"notify_quote" boolean DEFAULT true,
	"notify_repost" boolean DEFAULT false,
	"notify_like" boolean DEFAULT false,
	"notify_dm" boolean DEFAULT true,
	"notify_linkedin_post" boolean DEFAULT true,
	"notify_linkedin_reply" boolean DEFAULT true,
	"notify_linkedin_like" boolean DEFAULT false,
	"notify_linkedin_repost" boolean DEFAULT false,
	"notify_reddit_post" boolean DEFAULT true,
	"notify_reddit_comment" boolean DEFAULT true,
	"notify_reddit_upvote" boolean DEFAULT false,
	"notify_reddit_downvote" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "agents"."sms_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"phone_number" text NOT NULL,
	"status" text DEFAULT 'awaiting_response' NOT NULL,
	"last_message_sent" text,
	"last_message_received" text,
	"user_response" text,
	"rejection_reason" text,
	"awaiting_rejection_reason" boolean DEFAULT false,
	"sent_at" timestamp with time zone DEFAULT now(),
	"responded_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "agents"."sms_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"twilio_message_sid" text,
	"direction" text NOT NULL,
	"from_number" text NOT NULL,
	"to_number" text NOT NULL,
	"message_body" text NOT NULL,
	"status" text NOT NULL,
	"error_code" text,
	"error_message" text,
	"action_id" uuid,
	"agent_id" uuid,
	"conversation_id" uuid,
	"created_at" timestamp with time zone DEFAULT now(),
	"delivered_at" timestamp with time zone,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	CONSTRAINT "sms_logs_twilio_message_sid_unique" UNIQUE("twilio_message_sid")
);
--> statement-breakpoint
ALTER TABLE "agents"."agent_sms_settings" ADD CONSTRAINT "agent_sms_settings_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."sms_conversations" ADD CONSTRAINT "sms_conversations_action_id_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."sms_conversations" ADD CONSTRAINT "sms_conversations_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."sms_logs" ADD CONSTRAINT "sms_logs_action_id_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."actions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."sms_logs" ADD CONSTRAINT "sms_logs_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."sms_logs" ADD CONSTRAINT "sms_logs_conversation_id_sms_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "agents"."sms_conversations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_agent_sms_settings_agent_id" ON "agents"."agent_sms_settings" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "idx_agent_sms_settings_enabled" ON "agents"."agent_sms_settings" USING btree ("enabled");--> statement-breakpoint
CREATE INDEX "idx_sms_conversations_action_id" ON "agents"."sms_conversations" USING btree ("action_id");--> statement-breakpoint
CREATE INDEX "idx_sms_conversations_status" ON "agents"."sms_conversations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_sms_conversations_expires_at" ON "agents"."sms_conversations" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_sms_conversations_phone_number" ON "agents"."sms_conversations" USING btree ("phone_number");--> statement-breakpoint
CREATE INDEX "idx_sms_logs_twilio_sid" ON "agents"."sms_logs" USING btree ("twilio_message_sid");--> statement-breakpoint
CREATE INDEX "idx_sms_logs_action_id" ON "agents"."sms_logs" USING btree ("action_id");--> statement-breakpoint
CREATE INDEX "idx_sms_logs_direction" ON "agents"."sms_logs" USING btree ("direction");--> statement-breakpoint
CREATE INDEX "idx_sms_logs_created_at" ON "agents"."sms_logs" USING btree ("created_at");