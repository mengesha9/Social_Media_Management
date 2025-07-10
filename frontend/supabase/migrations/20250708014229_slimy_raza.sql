ALTER TABLE "agents"."memories" ALTER COLUMN "embedding" SET DATA TYPE vector(1024);--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "context_id" text;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "context_type" text;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "importance" real DEFAULT 1;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "feedback" jsonb;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "access_count" real DEFAULT 0;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "last_accessed" timestamp;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "metadata" jsonb;--> statement-breakpoint
ALTER TABLE "agents"."memories" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE INDEX "memories_agent_id_idx" ON "agents"."memories" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "memories_context_idx" ON "agents"."memories" USING btree ("context_id","context_type");--> statement-breakpoint
CREATE INDEX "memories_created_at_idx" ON "agents"."memories" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "memories_importance_idx" ON "agents"."memories" USING btree ("importance");