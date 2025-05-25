alter
   publication supabase_realtime add table actions;
 
 -- remove the extension first
 DROP EXTENSION IF EXISTS timescaledb;
 
 -- then create the extension
 CREATE EXTENSION IF NOT EXISTS timescaledb;
 
 select create_hypertable('agent_metrics', 'time');

 create function public.handle_new_user()
 returns trigger
 set search_path = ''
 as $$
 begin
   insert into public.users (id, full_name, email, stripe_customer_id, timezone)
   values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'email', new.raw_user_meta_data->>'stripe_customer_id', new.raw_user_meta_data->>'timezone');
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
 
 -- Trigger for content_blocks table
 CREATE TRIGGER update_content_blocks_updated_at
     BEFORE UPDATE ON content_blocks
     FOR EACH ROW
     EXECUTE FUNCTION update_updated_at_column();
 
 -- Trigger for pages table
 CREATE TRIGGER update_pages_updated_at
     BEFORE UPDATE ON pages
     FOR EACH ROW
     EXECUTE FUNCTION update_updated_at_column();
 
 -- Trigger for sections table
 CREATE TRIGGER update_sections_updated_at
     BEFORE UPDATE ON sections
     FOR EACH ROW
     EXECUTE FUNCTION update_updated_at_column();