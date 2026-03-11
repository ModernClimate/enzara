-- ============================================================
-- 002_auth_trigger.sql
-- Mirror auth.users → public.users on signup
-- ============================================================

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (user_id, email, name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', new.email),
    'rsm'
  );
  return new;
end;
$$ language plpgsql security definer;

-- Drop and recreate to allow re-running the migration
drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
