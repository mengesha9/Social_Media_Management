ALTER TABLE "agents"."agents" DROP CONSTRAINT "agents_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "agents"."agents" DROP CONSTRAINT "agents_character_id_characters_id_fk";
--> statement-breakpoint
ALTER TABLE "agents"."agents" DROP CONSTRAINT "agents_settings_id_agent_settings_id_fk";
--> statement-breakpoint
ALTER TABLE "agents"."credentials" DROP CONSTRAINT "credentials_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "agents"."agents" DROP COLUMN "user_id";--> statement-breakpoint
ALTER TABLE "agents"."agents" DROP COLUMN "character_id";--> statement-breakpoint
ALTER TABLE "agents"."agents" DROP COLUMN "settings_id";--> statement-breakpoint
ALTER TABLE "agents"."credentials" DROP COLUMN "user_id";