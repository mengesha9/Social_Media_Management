ALTER TABLE characters
ADD COLUMN daily_engagement_rules JSONB DEFAULT '[]'::jsonb;
