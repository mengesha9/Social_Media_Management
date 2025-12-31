-- Manual SQL to create LinkedIn scraping tables
-- Use this if db:push fails with drizzle-kit errors
-- Run via: psql $DATABASE_URL -f manual-create-linkedin-tables.sql
-- Or via Supabase Studio SQL editor

-- Step 1: Create enums (if they don't exist)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'linkedin_scrape_job_status') THEN
    CREATE TYPE linkedin_scrape_job_status AS ENUM ('running', 'completed', 'failed');
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'linkedin_scrape_log_level') THEN
    CREATE TYPE linkedin_scrape_log_level AS ENUM ('info', 'warn', 'error');
  END IF;
END $$;

-- Step 2: Create linkedin_keyword_searches table
CREATE TABLE IF NOT EXISTS linkedin_keyword_searches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  keywords TEXT NOT NULL,
  search_url TEXT NOT NULL,
  polling_interval_minutes INTEGER NOT NULL,
  max_results_per_scrape INTEGER NOT NULL,
  next_scheduled_at TIMESTAMP NOT NULL,
  last_scraped_at TIMESTAMP,
  is_active BOOLEAN NOT NULL DEFAULT true,
  total_posts_scraped INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

-- Step 3: Create indexes for linkedin_keyword_searches
CREATE INDEX IF NOT EXISTS linkedin_keyword_searches_user_id_idx ON linkedin_keyword_searches(user_id);
CREATE INDEX IF NOT EXISTS linkedin_keyword_searches_next_scheduled_at_idx ON linkedin_keyword_searches(next_scheduled_at);
CREATE INDEX IF NOT EXISTS linkedin_keyword_searches_is_active_idx ON linkedin_keyword_searches(is_active);

-- Step 4: Create linkedin_scrape_jobs table
CREATE TABLE IF NOT EXISTS linkedin_scrape_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword_search_id UUID NOT NULL REFERENCES linkedin_keyword_searches(id) ON DELETE CASCADE,
  status linkedin_scrape_job_status NOT NULL DEFAULT 'running',
  posts_scraped INTEGER NOT NULL DEFAULT 0,
  posts_inserted INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMP NOT NULL DEFAULT now(),
  completed_at TIMESTAMP,
  account_label TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

-- Step 5: Create indexes for linkedin_scrape_jobs
CREATE INDEX IF NOT EXISTS linkedin_scrape_jobs_keyword_search_id_idx ON linkedin_scrape_jobs(keyword_search_id);
CREATE INDEX IF NOT EXISTS linkedin_scrape_jobs_status_idx ON linkedin_scrape_jobs(status);
CREATE INDEX IF NOT EXISTS linkedin_scrape_jobs_started_at_idx ON linkedin_scrape_jobs(started_at);

-- Step 6: Create linkedin_scrape_logs table
CREATE TABLE IF NOT EXISTS linkedin_scrape_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES linkedin_scrape_jobs(id) ON DELETE CASCADE,
  level linkedin_scrape_log_level NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

-- Step 7: Create indexes for linkedin_scrape_logs
CREATE INDEX IF NOT EXISTS linkedin_scrape_logs_job_id_idx ON linkedin_scrape_logs(job_id);
CREATE INDEX IF NOT EXISTS linkedin_scrape_logs_created_at_idx ON linkedin_scrape_logs(created_at);

-- Step 8: Add sourceType and sourceJobId to linkedin_post_dump (if not already added)
-- Check if columns exist first, then add if missing
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'linkedin_post_dump' AND column_name = 'source_type') THEN
    ALTER TABLE linkedin_post_dump ADD COLUMN source_type TEXT DEFAULT 'manual';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'linkedin_post_dump' AND column_name = 'source_job_id') THEN
    ALTER TABLE linkedin_post_dump ADD COLUMN source_job_id UUID REFERENCES linkedin_scrape_jobs(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Step 9: Create index for source_job_id if column was added
CREATE INDEX IF NOT EXISTS linkedin_post_dump_source_job_id_idx ON linkedin_post_dump(source_job_id) WHERE source_job_id IS NOT NULL;

