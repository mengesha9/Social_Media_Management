ALTER TABLE "actions" ALTER COLUMN "client" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "agents"."agents" ALTER COLUMN "client" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "agents"."credentials" ALTER COLUMN "client" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."agent_client";--> statement-breakpoint
CREATE TYPE "public"."agent_client" AS ENUM('twitter', 'linkedin');--> statement-breakpoint
ALTER TABLE "actions" ALTER COLUMN "client" SET DATA TYPE "public"."agent_client" USING "client"::"public"."agent_client";--> statement-breakpoint
ALTER TABLE "agents"."agents" ALTER COLUMN "client" SET DATA TYPE "public"."agent_client" USING "client"::"public"."agent_client";--> statement-breakpoint
ALTER TABLE "agents"."credentials" ALTER COLUMN "client" SET DATA TYPE "public"."agent_client" USING "client"::"public"."agent_client";