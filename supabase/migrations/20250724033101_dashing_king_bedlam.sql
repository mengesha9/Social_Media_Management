ALTER TABLE "brigs"
DROP CONSTRAINT IF EXISTS "brigs_agent_id_agents_id_fk";

--> statement-breakpoint
ALTER TABLE "brigs"
ADD COLUMN "character_id" uuid NOT NULL;

--> statement-breakpoint
ALTER TABLE "brigs" ADD CONSTRAINT "brigs_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "characters" ("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
ALTER TABLE "brigs"
DROP COLUMN "agent_id";