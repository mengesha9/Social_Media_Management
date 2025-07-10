ALTER TABLE "actions" ALTER COLUMN "client" SET DATA TYPE "public"."agent_client" USING "client"::"public"."agent_client";--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD COLUMN "character_id" uuid;--> statement-breakpoint
ALTER TABLE "agents"."credentials" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agents" ADD CONSTRAINT "agents_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."credentials" ADD CONSTRAINT "credentials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;