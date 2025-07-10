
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