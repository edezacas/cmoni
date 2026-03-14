-- Assign superadmin role to edezacas@gmail.com.
-- Uses UPSERT so it works whether or not the profile row already exists
-- (existing users predate the trigger in 001_profiles_roles.sql).
insert into public.profiles (id, email, roles)
select id, email, array['user', 'superadmin']
from auth.users
where email = 'edezacas@gmail.com'
on conflict (id) do update
  set roles = array['user', 'superadmin'];
