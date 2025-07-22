CREATE TYPE "public"."platform" AS ENUM('twitter', 'linkedin');--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "platform" "platform" DEFAULT 'twitter' NOT NULL;--> statement-breakpoint
ALTER TABLE "onboarding" ADD COLUMN "agent_id" uuid;--> statement-breakpoint
ALTER TABLE "onboarding" ADD CONSTRAINT "onboarding_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Update existing records to link with their corresponding agents
UPDATE "onboarding" SET "agent_id" = (
  SELECT a.id 
  FROM "agents"."agents" a 
  WHERE a.user_id = "onboarding".user_id 
  AND a.character_id = "onboarding".character_id
  LIMIT 1
) WHERE "character_id" IS NOT NULL;