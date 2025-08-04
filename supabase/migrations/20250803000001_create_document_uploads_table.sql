-- Create document uploads table in the public schema
CREATE TABLE IF NOT EXISTS public.document_uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID REFERENCES agents.agents(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    path TEXT NOT NULL,
    parsed_path TEXT,
    size INTEGER NOT NULL,
    mime_type TEXT NOT NULL,
    ai_summary JSONB,
    can_use BOOLEAN NOT NULL DEFAULT true,
    is_parsed BOOLEAN NOT NULL DEFAULT false,
    parse_error TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create index on agent_id for faster queries
CREATE INDEX IF NOT EXISTS idx_document_uploads_agent_id ON public.document_uploads(agent_id);

-- Create index on can_use for filtering available documents
CREATE INDEX IF NOT EXISTS idx_document_uploads_can_use ON public.document_uploads(can_use);

-- Create index on is_parsed for filtering parsed documents
CREATE INDEX IF NOT EXISTS idx_document_uploads_is_parsed ON public.document_uploads(is_parsed);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_document_uploads_updated_at 
    BEFORE UPDATE ON public.document_uploads 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS
ALTER TABLE public.document_uploads ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (similar to image uploads)
CREATE POLICY "Users can view their own agent documents" ON public.document_uploads
    FOR SELECT USING (
        agent_id IN (
            SELECT id FROM agents.agents 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert documents for their own agents" ON public.document_uploads
    FOR INSERT WITH CHECK (
        agent_id IN (
            SELECT id FROM agents.agents 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update their own agent documents" ON public.document_uploads
    FOR UPDATE USING (
        agent_id IN (
            SELECT id FROM agents.agents 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete their own agent documents" ON public.document_uploads
    FOR DELETE USING (
        agent_id IN (
            SELECT id FROM agents.agents 
            WHERE user_id = auth.uid()
        )
    );