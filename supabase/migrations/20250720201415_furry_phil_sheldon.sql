ALTER TABLE "brigs" RENAME COLUMN "agent_id" TO "character_id";--> statement-breakpoint
ALTER TABLE "brigs" DROP CONSTRAINT "brigs_agent_id_agents_id_fk";
--> statement-breakpoint
ALTER TABLE "brigs" ADD CONSTRAINT "brigs_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;