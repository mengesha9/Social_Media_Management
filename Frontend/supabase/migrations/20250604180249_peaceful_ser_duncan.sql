ALTER TABLE "users" ADD COLUMN "stripe_customer_id" text NOT NULL DEFAULT '';

-- we have to replate the user creation function, so we drop the trigger and function
-- doing in transaction
BEGIN;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP FUNCTION IF EXISTS public.handle_new_user();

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
COMMIT;