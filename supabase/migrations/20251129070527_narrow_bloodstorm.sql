CREATE TABLE "action_classifications" (
	"action_id" uuid PRIMARY KEY NOT NULL,
	"agent_id" uuid NOT NULL,
	"client" "agent_client" NOT NULL,
	"post_type" text NOT NULL,
	"intent" text NOT NULL,
	"content_theme" text NOT NULL,
	"confidence" real DEFAULT 0.5 NOT NULL,
	"classifier_version" text NOT NULL,
	"source" text DEFAULT 'heuristic' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agents"."incoming_replies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"platform_reply_id" text NOT NULL,
	"author_username" text NOT NULL,
	"author_id" text NOT NULL,
	"reply_content" text NOT NULL,
	"parent_platform_id" text NOT NULL,
	"parent_action_id" uuid,
	"conversation_depth" integer DEFAULT 1 NOT NULL,
	"processed" boolean DEFAULT false NOT NULL,
	"response_generated" boolean DEFAULT false NOT NULL,
	"response_action_id" uuid,
	"flagged_as_spam" boolean DEFAULT false NOT NULL,
	"flagged_as_inappropriate" boolean DEFAULT false NOT NULL,
	"moderation_score" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"processed_at" timestamp,
	CONSTRAINT "incoming_replies_platform_reply_id_unique" UNIQUE("platform_reply_id")
);
--> statement-breakpoint
CREATE TABLE "agents"."user_engagement_preferences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"platform_user_id" text NOT NULL,
	"platform_username" text NOT NULL,
	"total_interactions" integer DEFAULT 1 NOT NULL,
	"last_interaction_at" timestamp NOT NULL,
	"first_interaction_at" timestamp NOT NULL,
	"positive_engagements" integer DEFAULT 0 NOT NULL,
	"negative_engagements" integer DEFAULT 0 NOT NULL,
	"auto_response_enabled" boolean DEFAULT true NOT NULL,
	"max_replies_per_day" integer DEFAULT 3 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flowglad_checkouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"flowglad_checkout_session_id" text NOT NULL,
	"nonce" uuid DEFAULT gen_random_uuid() NOT NULL,
	"checkout_succeeded" boolean DEFAULT false NOT NULL,
	"agent_created" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"agent_id" uuid,
	CONSTRAINT "flowglad_checkouts_flowglad_checkout_session_id_unique" UNIQUE("flowglad_checkout_session_id"),
	CONSTRAINT "flowglad_checkouts_nonce_unique" UNIQUE("nonce")
);
--> statement-breakpoint
CREATE TABLE "agents"."cadence_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"platform" "agent_client" NOT NULL,
	"snapshot" jsonb NOT NULL,
	"data_window_start" timestamp NOT NULL,
	"data_window_end" timestamp NOT NULL,
	"sample_size" integer DEFAULT 0 NOT NULL,
	"confidence_score" real DEFAULT 0 NOT NULL,
	"source" text DEFAULT 'memories' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cadence_snapshots_agent_platform_idx" UNIQUE("agent_id","platform")
);
--> statement-breakpoint
-- ALTER TABLE "characters" ADD COLUMN "ephemeral_context" jsonb DEFAULT 'null'::jsonb;--> statement-breakpoint
ALTER TABLE "action_classifications" ADD CONSTRAINT "action_classifications_action_id_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_classifications" ADD CONSTRAINT "action_classifications_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."incoming_replies" ADD CONSTRAINT "incoming_replies_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."incoming_replies" ADD CONSTRAINT "incoming_replies_parent_action_id_actions_id_fk" FOREIGN KEY ("parent_action_id") REFERENCES "public"."actions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."incoming_replies" ADD CONSTRAINT "incoming_replies_response_action_id_actions_id_fk" FOREIGN KEY ("response_action_id") REFERENCES "public"."actions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."user_engagement_preferences" ADD CONSTRAINT "user_engagement_preferences_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flowglad_checkouts" ADD CONSTRAINT "flowglad_checkouts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flowglad_checkouts" ADD CONSTRAINT "flowglad_checkouts_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."cadence_snapshots" ADD CONSTRAINT "cadence_snapshots_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "action_classifications_agent_intent_idx" ON "action_classifications" USING btree ("agent_id","intent");--> statement-breakpoint
CREATE INDEX "action_classifications_agent_theme_idx" ON "action_classifications" USING btree ("agent_id","content_theme");--> statement-breakpoint
CREATE INDEX "action_classifications_client_post_type_idx" ON "action_classifications" USING btree ("client","post_type");--> statement-breakpoint
CREATE INDEX "cadence_snapshots_platform_idx" ON "agents"."cadence_snapshots" USING btree ("platform");