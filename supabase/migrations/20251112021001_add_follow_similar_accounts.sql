CREATE TABLE IF NOT EXISTS "follow_similar_accounts" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "agent_id" uuid NOT NULL REFERENCES "agents"."agents"("id") ON DELETE CASCADE,
    "platform" text NOT NULL DEFAULT 'twitter',
    "target_account_id" text NOT NULL,
    "target_username" text,
    "notes" text,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "follow_similar_accounts_agent_platform_account_idx"
    ON "follow_similar_accounts" USING btree ("agent_id", "platform", "target_account_id");--> statement-breakpoint


