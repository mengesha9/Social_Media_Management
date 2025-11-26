CREATE TABLE "flowglad_checkouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"flowglad_checkout_session_id" text NOT NULL,
	"checkout_succeeded" boolean DEFAULT false NOT NULL,
	"agent_created" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"agent_id" uuid,
	CONSTRAINT "flowglad_checkouts_flowglad_checkout_session_id_unique" UNIQUE("flowglad_checkout_session_id")
);
--> statement-breakpoint
ALTER TABLE "flowglad_checkouts" ADD CONSTRAINT "flowglad_checkouts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flowglad_checkouts" ADD CONSTRAINT "flowglad_checkouts_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE set null ON UPDATE no action;