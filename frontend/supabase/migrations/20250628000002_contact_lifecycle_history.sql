-- Create contact lifecycle history table to track stage changes over time
CREATE TABLE IF NOT EXISTS "crm_contact_lifecycle_history" (
  "id" uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "contact_id" uuid NOT NULL REFERENCES "crm_contacts"("id") ON DELETE CASCADE,
  "previous_stage" "lifecycle_stage",
  "new_stage" "lifecycle_stage" NOT NULL,
  "changed_at" timestamp NOT NULL DEFAULT now(),
  "sync_log_id" uuid REFERENCES "crm_sync_logs"("id"),
  "source" text DEFAULT 'hubspot_sync', -- 'hubspot_sync', 'manual', 'webhook', etc.
  "notes" text,
  "created_at" timestamp NOT NULL DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS "idx_lifecycle_history_contact_id" ON "crm_contact_lifecycle_history" ("contact_id");
CREATE INDEX IF NOT EXISTS "idx_lifecycle_history_changed_at" ON "crm_contact_lifecycle_history" ("changed_at");
CREATE INDEX IF NOT EXISTS "idx_lifecycle_history_new_stage" ON "crm_contact_lifecycle_history" ("new_stage");
CREATE INDEX IF NOT EXISTS "idx_lifecycle_history_contact_stage" ON "crm_contact_lifecycle_history" ("contact_id", "changed_at");

-- Create a function to automatically track lifecycle changes
CREATE OR REPLACE FUNCTION track_lifecycle_stage_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Only insert if the lifecycle_stage actually changed
  IF OLD.lifecycle_stage IS DISTINCT FROM NEW.lifecycle_stage THEN
    INSERT INTO crm_contact_lifecycle_history (
      contact_id,
      previous_stage,
      new_stage,
      changed_at,
      source,
      notes
    ) VALUES (
      NEW.id,
      OLD.lifecycle_stage,
      NEW.lifecycle_stage,
      NEW.updated_at,
      'hubspot_sync',
      'Stage changed from ' || COALESCE(OLD.lifecycle_stage::text, 'null') || ' to ' || NEW.lifecycle_stage::text
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically track changes
DROP TRIGGER IF EXISTS trigger_track_lifecycle_changes ON crm_contacts;
CREATE TRIGGER trigger_track_lifecycle_changes
  AFTER UPDATE ON crm_contacts
  FOR EACH ROW
  EXECUTE FUNCTION track_lifecycle_stage_change();

-- Populate initial history for existing contacts (one-time operation)
INSERT INTO crm_contact_lifecycle_history (
  contact_id,
  previous_stage,
  new_stage,
  changed_at,
  source,
  notes
)
SELECT 
  id,
  NULL as previous_stage,
  lifecycle_stage,
  created_at,
  'initial_import',
  'Initial lifecycle stage on contact creation'
FROM crm_contacts
WHERE lifecycle_stage IS NOT NULL
ON CONFLICT DO NOTHING; 