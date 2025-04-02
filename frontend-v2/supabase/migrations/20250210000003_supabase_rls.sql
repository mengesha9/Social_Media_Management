alter table public.users enable row level security;

create policy "Public users are viewable by everyone." on public.users for
select
    using (true);

create policy "Users can insert their own profile." on public.users for insert
with
    check (
        (
            select
                auth.uid ()
        ) = id
    );

create policy "Users can update own profile." on public.users for
update using (
    (
        select
            auth.uid ()
    ) = id
);

-- Actions table RLS
alter table public.actions enable row level security;

create policy "Users can only access actions for their own agents" on public.actions for all using (
    exists (
        select
            1
        from
            public.agent_data
        where
            agent_data.id = actions.agent_id
            and agent_data.user_id = auth.uid ()
    )
);

-- Agent-related tables RLS
alter table public.agent_auth enable row level security;

alter table public.agent_background_data enable row level security;

alter table public.agent_behavior_limits enable row level security;

alter table public.agent_runtime_sessions enable row level security;

alter table public.agent_metrics enable row level security;

alter table public.agent_data enable row level security;

create policy "Users can only access their own agent data" on public.agent_auth for all using (
    exists (
        select
            1
        from
            public.agent_data
        where
            agent_data.id = agent_auth.agent_id
            and agent_data.user_id = auth.uid ()
    )
);

create policy "Users can only access their own agent background data" on public.agent_background_data for all using (
    exists (
        select
            1
        from
            public.agent_data
        where
            agent_data.id = agent_background_data.agent_id
            and agent_data.user_id = auth.uid ()
    )
);

create policy "Users can only access their own agent behavior limits" on public.agent_behavior_limits for all using (
    exists (
        select
            1
        from
            public.agent_data
        where
            agent_data.id = agent_behavior_limits.agent_id
            and agent_data.user_id = auth.uid ()
    )
);

create policy "Users can only access their own agent runtime sessions" on public.agent_runtime_sessions for all using (
    exists (
        select
            1
        from
            public.agent_data
        where
            agent_data.id = agent_runtime_sessions.agent_id
            and agent_data.user_id = auth.uid ()
    )
);

create policy "Users can only access their own agent metrics" on public.agent_metrics for all using (
    exists (
        select
            1
        from
            public.agent_data
        where
            agent_data.id = agent_metrics.agent_id
            and agent_data.user_id = auth.uid ()
    )
);

create policy "Users can only access their own agent data" on public.agent_data for all using (user_id = auth.uid ());

-- Characters table RLS
alter table public.characters enable row level security;

create policy "Anyone can read characters" on public.characters for
select
    using (true);

create policy "Users can only modify characters they own through their agents" on public.characters for all using (
    exists (
        select
            1
        from
            public.agent_data
        where
            agent_data.character_id = characters.id
            and agent_data.user_id = auth.uid ()
    )
);

-- Subscriptions table RLS
alter table public.subscriptions enable row level security;

create policy "Users can only read their own subscriptions" on public.subscriptions for
select
    using (user_id = auth.uid ());

-- User onboarding table RLS
alter table public.user_onboarding enable row level security;

create policy "Users can only access their own onboarding data" on public.user_onboarding for all using (user_id = auth.uid ());

-- Enable RLS for content_blocks
ALTER TABLE content_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access for all users" ON content_blocks FOR
SELECT
    TO public USING (true);

-- Enable RLS for pages
ALTER TABLE pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access for all users" ON pages FOR
SELECT
    TO public USING (true);

-- Enable RLS for sections
ALTER TABLE sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access for all users" ON sections FOR
SELECT
    TO public USING (true);