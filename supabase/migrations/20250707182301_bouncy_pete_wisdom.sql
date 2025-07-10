ALTER TABLE "agents"."agents" RENAME COLUMN "userId" TO "user_id";--> statement-breakpoint
ALTER TABLE "agents"."agents" RENAME COLUMN "characterId" TO "character_id";--> statement-breakpoint
ALTER TABLE "agents"."agents" DROP CONSTRAINT "agents_userId_users_id_fk";
--> statement-breakpoint
ALTER TABLE "agents"."agents" DROP CONSTRAINT "agents_characterId_characters_id_fk";
--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;