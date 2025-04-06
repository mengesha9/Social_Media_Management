CREATE TYPE "public"."status" AS ENUM('rejected', 'pending', 'approved');--> statement-breakpoint
CREATE TYPE "public"."action_type" AS ENUM('post', 'reply', 'like', 'repost');--> statement-breakpoint
ALTER TABLE "actions" ALTER COLUMN "type" SET DATA TYPE action_type;--> statement-breakpoint
ALTER TABLE "actions" ALTER COLUMN "status" SET DATA TYPE status;--> statement-breakpoint

