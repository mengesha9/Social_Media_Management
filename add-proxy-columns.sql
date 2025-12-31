-- Add missing proxy columns to agents table
-- These columns are defined in the schema but missing from the database

DO $$ 
BEGIN
  -- Add proxy_country if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'agents' AND table_name = 'agents' AND column_name = 'proxy_country') THEN
    ALTER TABLE agents.agents ADD COLUMN proxy_country TEXT;
  END IF;
  
  -- Add proxy_state if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'agents' AND table_name = 'agents' AND column_name = 'proxy_state') THEN
    ALTER TABLE agents.agents ADD COLUMN proxy_state TEXT;
  END IF;
  
  -- Add proxy_city if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'agents' AND table_name = 'agents' AND column_name = 'proxy_city') THEN
    ALTER TABLE agents.agents ADD COLUMN proxy_city TEXT;
  END IF;
  
  -- Add proxy_zip if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'agents' AND table_name = 'agents' AND column_name = 'proxy_zip') THEN
    ALTER TABLE agents.agents ADD COLUMN proxy_zip TEXT;
  END IF;
  
  -- Add proxy_location_selected if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'agents' AND table_name = 'agents' AND column_name = 'proxy_location_selected') THEN
    ALTER TABLE agents.agents ADD COLUMN proxy_location_selected BOOLEAN NOT NULL DEFAULT false;
  END IF;
END $$;
