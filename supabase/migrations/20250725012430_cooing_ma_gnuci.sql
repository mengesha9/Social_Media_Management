
--> statement-breakpoint
DROP INDEX "agents"."memories_context_idx";--> statement-breakpoint
DROP INDEX "agents"."memories_importance_idx";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "unsubscribe_token" SET DATA TYPE uuid;--> statement-breakpoint
ALTER TABLE "agents"."memories" ALTER COLUMN "content" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "action" text NOT NULL;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "platform" text NOT NULL;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "target_user_id" text;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "tags" jsonb;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "executed_at" timestamp;--> statement-breakpoint
ALTER TABLE "slack_connect_invitations" ADD CONSTRAINT "slack_connect_invitations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "memories_action_idx" ON "agents"."memories" USING btree ("action");--> statement-breakpoint
CREATE INDEX "memories_platform_idx" ON "agents"."memories" USING btree ("platform");--> statement-breakpoint
CREATE INDEX "memories_status_idx" ON "agents"."memories" USING btree ("status");--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "type";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "similarity";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "parent_id";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "context_id";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "context_type";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "user_id";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "importance";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "access_count";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "last_accessed";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "metadata";--> statement-breakpoint
ALTER TABLE "agents"."memories" DROP COLUMN "updated_at";