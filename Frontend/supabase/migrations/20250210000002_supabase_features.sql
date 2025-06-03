alter
   publication supabase_realtime add table actions;
 
 -- remove the extension first
 DROP EXTENSION IF EXISTS timescaledb;
 
 -- then create the extension
 CREATE EXTENSION IF NOT EXISTS timescaledb;
 
 select create_hypertable('agent_metrics', 'time');

-- !! MIGRATION NOTE: we removed stripe_customer_id from the users table so drop old func, and add this new one below
 create function public.handle_new_user()
 returns trigger
 set search_path = ''
 as $$
 begin
   insert into public.users (id, full_name, email, timezone)
   values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'email', new.raw_user_meta_data->>'timezone');
   return new;
 end;
 $$ language plpgsql security definer;
 create trigger on_auth_user_created
   after insert on auth.users
   for each row execute procedure public.handle_new_user();
 
 CREATE OR REPLACE FUNCTION update_updated_at_column()
 RETURNS TRIGGER AS $$
 begin
     new.updated_at = now();
     return new;
 end;
 $$ language plpgsql;
 