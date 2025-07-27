ALTER TABLE "agent_metrics" DROP CONSTRAINT "agent_metrics_agent_id_agents_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_metrics" DROP COLUMN "agent_id";