alter
  publication supabase_realtime add table actions;

CREATE EXTENSION IF NOT EXISTS timescaledb;

select create_hypertable('agent_metrics', 'time');