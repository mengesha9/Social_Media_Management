-- Create review link status enum if it does not exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_link_status') THEN
        CREATE TYPE review_link_status AS ENUM ('active', 'revoked', 'expired', 'completed');
    END IF;
END$$;

-- Create review feedback type enum if it does not exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_feedback_type') THEN
        CREATE TYPE review_feedback_type AS ENUM ('comment', 'approved', 'rejected');
    END IF;
END$$;

-- Create review_links table
CREATE TABLE IF NOT EXISTS public.review_links (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    agent_id uuid NOT NULL,
    created_by_user_id uuid,
    token text NOT NULL,
    status review_link_status NOT NULL DEFAULT 'active',
    expires_at timestamp,
    recipient_email text,
    recipient_phone text,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    notes text,
    view_count integer NOT NULL DEFAULT 0,
    first_viewed_at timestamp,
    last_viewed_at timestamp,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
);

-- Add foreign keys for review_links
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'review_links_agent_id_fkey'
    ) THEN
        ALTER TABLE public.review_links
            ADD CONSTRAINT review_links_agent_id_fkey
                FOREIGN KEY (agent_id)
                REFERENCES agents.agents (id)
                ON DELETE CASCADE
                ON UPDATE NO ACTION;
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'review_links_created_by_user_id_fkey'
    ) THEN
        ALTER TABLE public.review_links
            ADD CONSTRAINT review_links_created_by_user_id_fkey
                FOREIGN KEY (created_by_user_id)
                REFERENCES public.users (id)
                ON DELETE SET NULL
                ON UPDATE NO ACTION;
    END IF;
END$$;

-- Unique token and supporting indexes
CREATE UNIQUE INDEX IF NOT EXISTS review_links_token_unique ON public.review_links (token);
CREATE INDEX IF NOT EXISTS review_links_agent_idx ON public.review_links (agent_id);
CREATE INDEX IF NOT EXISTS review_links_status_idx ON public.review_links (status);

-- Create review_link_actions table
CREATE TABLE IF NOT EXISTS public.review_link_actions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    review_link_id uuid NOT NULL,
    action_id uuid NOT NULL,
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamp NOT NULL DEFAULT now()
);

-- Add foreign keys for review_link_actions
ALTER TABLE public.review_link_actions
    ADD CONSTRAINT review_link_actions_review_link_id_fkey
        FOREIGN KEY (review_link_id)
        REFERENCES public.review_links (id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION;

ALTER TABLE public.review_link_actions
    ADD CONSTRAINT review_link_actions_action_id_fkey
        FOREIGN KEY (action_id)
        REFERENCES public.actions (id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION;

-- Unique constraint and indexes for review_link_actions
CREATE UNIQUE INDEX IF NOT EXISTS review_link_actions_unique ON public.review_link_actions (review_link_id, action_id);
CREATE INDEX IF NOT EXISTS review_link_actions_action_idx ON public.review_link_actions (action_id);

-- Create review_feedback table
CREATE TABLE IF NOT EXISTS public.review_feedback (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    review_link_id uuid NOT NULL,
    action_id uuid,
    feedback_type review_feedback_type NOT NULL DEFAULT 'comment',
    comment text,
    author_name text,
    author_email text,
    author_phone text,
    metadata jsonb,
    is_resolved boolean NOT NULL DEFAULT false,
    submitted_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
);

-- Add foreign keys for review_feedback
ALTER TABLE public.review_feedback
    ADD CONSTRAINT review_feedback_review_link_id_fkey
        FOREIGN KEY (review_link_id)
        REFERENCES public.review_links (id)
        ON DELETE CASCADE
        ON UPDATE NO ACTION;

ALTER TABLE public.review_feedback
    ADD CONSTRAINT review_feedback_action_id_fkey
        FOREIGN KEY (action_id)
        REFERENCES public.actions (id)
        ON DELETE SET NULL
        ON UPDATE NO ACTION;

-- Supporting indexes for review_feedback
CREATE INDEX IF NOT EXISTS review_feedback_review_link_idx ON public.review_feedback (review_link_id);
CREATE INDEX IF NOT EXISTS review_feedback_action_idx ON public.review_feedback (action_id);
CREATE INDEX IF NOT EXISTS review_feedback_type_idx ON public.review_feedback (feedback_type);

