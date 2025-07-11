-- drop old func and trigger
drop trigger on_auth_user_created on auth.users;
drop function public.handle_new_user();

-- create new func and trigger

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

create trigger on_auth_user_created after insert on auth.users
   for each row execute procedure public.handle_new_user();
