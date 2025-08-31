-- Reddit platform value already added in previous migration
-- ALTER TYPE "public"."platform" ADD VALUE 'reddit';--> statement-breakpoint
ALTER TYPE "public"."action_type" ADD VALUE IF NOT EXISTS 'comment';--> statement-breakpoint
ALTER TYPE "public"."action_type" ADD VALUE IF NOT EXISTS 'upvote';--> statement-breakpoint
ALTER TYPE "public"."action_type" ADD VALUE IF NOT EXISTS 'downvote';--> statement-breakpoint
ALTER TYPE "public"."agent_client" ADD VALUE IF NOT EXISTS 'reddit';