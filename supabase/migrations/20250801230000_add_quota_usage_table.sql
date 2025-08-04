-- Create quota usage table for tracking API quotas per credentials
CREATE TABLE IF NOT EXISTS agents.quota_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credentials_id UUID NOT NULL REFERENCES agents.credentials(id) ON DELETE CASCADE,
  monthly_reads INTEGER NOT NULL DEFAULT 0,
  monthly_writes INTEGER NOT NULL DEFAULT 0,
  interval_tweets INTEGER NOT NULL DEFAULT 0,
  interval_start_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  month_start_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create unique constraint to ensure one quota record per credentials
CREATE UNIQUE INDEX IF NOT EXISTS quota_usage_credentials_id_unique ON agents.quota_usage(credentials_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS quota_usage_credentials_id_idx ON agents.quota_usage(credentials_id);