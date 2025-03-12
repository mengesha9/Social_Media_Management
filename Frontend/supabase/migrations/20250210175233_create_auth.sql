-- Create a table for public profiles
create table public.users (
  id uuid references auth.users on delete cascade not null primary key,
  email text not null,
  full_name text not null,
  created_at timestamp with time zone default now() not null,
  email_verified boolean DEFAULT false NOT NULL,
  plan text DEFAULT 'free' NOT NULL,
  stripe_subscription_id text,
  agent_limit integer DEFAULT 1 NOT NULL
);
-- Set up Row Level Security (RLS)
-- See https://supabase.com/docs/guides/auth/row-level-security for more details.
alter table public.users
  enable row level security;

create policy "Public users are viewable by everyone." on public.users
  for select using (true);

create policy "Users can insert their own profile." on public.users
  for insert with check ((select auth.uid()) = id);

create policy "Users can update own profile." on public.users
  for update using ((select auth.uid()) = id);

-- This trigger automatically creates a profile entry when a new user signs up via Supabase Auth.
-- See https://supabase.com/docs/guides/auth/managing-user-data#using-triggers for more details.
create function public.handle_new_user()
returns trigger
set search_path = ''
as $$
begin
  insert into public.users (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'email');
  return new;
end;
$$ language plpgsql security definer;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();