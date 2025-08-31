-- Add OAuth tokens table for Twitter OAuth 2.0 support
CREATE TABLE IF NOT EXISTS agents.oauth_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    credentials_id UUID REFERENCES agents.credentials(id) ON DELETE CASCADE,
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    token_type TEXT DEFAULT 'bearer',
    expires_at TIMESTAMP,
    scope TEXT,
    created_at TIMESTAMP DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS oauth_tokens_credentials_id_idx ON agents.oauth_tokens(credentials_id);
CREATE INDEX IF NOT EXISTS oauth_tokens_expires_at_idx ON agents.oauth_tokens(expires_at);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION agents.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER oauth_tokens_updated_at
    BEFORE UPDATE ON agents.oauth_tokens
    FOR EACH ROW
    EXECUTE FUNCTION agents.set_updated_at();