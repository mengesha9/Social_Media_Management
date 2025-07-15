DROP TABLE "public"."brigs";

CREATE TABLE "public"."brigs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"mbti" text NOT NULL,
	"energy" text,
	"mind" text,
	"nature" text,
	"tactics" text,
	"identity" text,
	"responses" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"personality" text,
	"role" text
);
-- ALTER TABLE "public"."characters" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "public"."brigs" ADD CONSTRAINT "brigs_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
