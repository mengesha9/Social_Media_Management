CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE agent_metrics (
  time TIMESTAMPTZ NOT NULL,
  agent_id UUID NOT NULL,
  client TEXT NOT NULL,
  likes_sent_count INT NOT NULL DEFAULT 0,
  posts_sent_count INT NOT NULL DEFAULT 0,
  replies_sent_count INT NOT NULL DEFAULT 0,
  reposts_sent_count INT NOT NULL DEFAULT 0,
  likes_received_count INT NOT NULL DEFAULT 0,
  replies_received_count INT NOT NULL DEFAULT 0,
  reposts_received_count INT NOT NULL DEFAULT 0,
  FOREIGN KEY (agent_id) REFERENCES agent_data(id) ON DELETE CASCADE,
  UNIQUE (time, agent_id, client)
);

select create_hypertable('agent_metrics', 'time');
