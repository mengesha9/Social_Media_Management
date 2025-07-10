CREATE TABLE "agents"."agent_coordination" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"owner_instance_id" text,
	"last_status_update" timestamp DEFAULT now() NOT NULL,
	"failover_count" real DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agent_coordination_agent_id_unique" UNIQUE("agent_id")
);
--> statement-breakpoint
CREATE TABLE "agents"."agent_locks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"instance_id" text NOT NULL,
	"lock_key" text NOT NULL,
	"acquired_at" timestamp DEFAULT now() NOT NULL,
	"last_heartbeat" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agent_locks_agent_id_unique" UNIQUE("agent_id")
);
--> statement-breakpoint
ALTER TABLE "agents"."agent_coordination" ADD CONSTRAINT "agent_coordination_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents"."agent_locks" ADD CONSTRAINT "agent_locks_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"."agents"("id") ON DELETE cascade ON UPDATE no action;

CREATE OR REPLACE FUNCTION pg_try_advisory_lock(key bigint)
RETURNS boolean LANGUAGE sql SECURITY DEFINER
AS $$ SELECT pg_try_advisory_lock(key); $$;

CREATE OR REPLACE FUNCTION pg_advisory_unlock(key bigint)
RETURNS boolean LANGUAGE sql SECURITY DEFINER  
AS $$ SELECT pg_advisory_unlock(key); $$;

CREATE OR REPLACE FUNCTION pg_advisory_unlock_all()
RETURNS void LANGUAGE sql SECURITY DEFINER
AS $$ SELECT pg_advisory_unlock_all(); $$;

GRANT EXECUTE ON FUNCTION pg_try_advisory_lock(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION pg_advisory_unlock(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION pg_advisory_unlock_all() TO authenticated;

ALTER TABLE agents.agent_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents.agent_coordination ENABLE ROW LEVEL SECURITY;
   
CREATE POLICY "Allow all operations on agent_locks" ON agents.agent_locks FOR ALL USING (true);
CREATE POLICY "Allow all operations on agent_coordination" ON agents.agent_coordination FOR ALL USING (true);