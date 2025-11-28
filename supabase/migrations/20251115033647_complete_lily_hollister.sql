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
ALTER TABLE "action_classifications" ADD CONSTRAINT "action_classifications_action_id_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_classifications" ADD CONSTRAINT "action_classifications_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "action_classifications_agent_intent_idx" ON "action_classifications" USING btree ("agent_id","intent");--> statement-breakpoint
CREATE INDEX "action_classifications_agent_theme_idx" ON "action_classifications" USING btree ("agent_id","content_theme");--> statement-breakpoint
CREATE INDEX "action_classifications_client_post_type_idx" ON "action_classifications" USING btree ("client","post_type");