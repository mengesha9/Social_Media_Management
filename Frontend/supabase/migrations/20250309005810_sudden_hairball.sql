ALTER TABLE "subscriptions" DROP CONSTRAINT "subscriptions_agent_id_agent_data_id_fk";
--> statement-breakpoint
ALTER TABLE "subscriptions" DROP COLUMN "agent_id";