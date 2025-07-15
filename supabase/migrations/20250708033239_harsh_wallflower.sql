ALTER TABLE "brigs" ADD COLUMN "mbti" text NOT NULL;--> statement-breakpoint
ALTER TABLE "brigs" ADD COLUMN "energy" text;--> statement-breakpoint
ALTER TABLE "brigs" ADD COLUMN "mind" text;--> statement-breakpoint
ALTER TABLE "brigs" ADD COLUMN "nature" text;--> statement-breakpoint
ALTER TABLE "brigs" ADD COLUMN "tactics" text;--> statement-breakpoint
ALTER TABLE "brigs" ADD COLUMN "identity" text;--> statement-breakpoint
ALTER TABLE "brigs" ADD COLUMN "personality" text;--> statement-breakpoint
ALTER TABLE "brigs" ADD COLUMN "role" text;--> statement-breakpoint
-- ALTER TABLE "characters" ADD CONSTRAINT "characters_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "eliza"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- ALTER TABLE "characters" ADD CONSTRAINT "characters_previous_character_id_characters_id_fk" FOREIGN KEY ("previous_character_id") REFERENCES "public"."characters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "result";--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "extroversion";--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "introversion";--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "sensing";--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "intuition";--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "thinking";--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "feeling";--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "judging";--> statement-breakpoint
ALTER TABLE "brigs" DROP COLUMN "perceiving";