-- ── Security hardening — resolves Supabase linter warnings ───────────────────

-- 1. Fix mutable search_path on is_superadmin
--    SET search_path = '' forces use of fully-qualified names, preventing
--    a malicious schema injected earlier in the search_path from hijacking calls.
create or replace function public.is_superadmin()
returns boolean language sql security definer stable
set search_path = ''
as $$
  select 'superadmin' = any(
    select unnest(roles) from public.profiles where id = auth.uid()
  );
$$;

-- 2. Fix mutable search_path on handle_new_user (same reason)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

-- 3. Replace the overly-permissive INSERT policy on profiles.
--    The trigger runs as SECURITY DEFINER (postgres role) which bypasses RLS,
--    so no INSERT policy is needed for it to work. Dropping WITH CHECK (true)
--    closes the hole that allowed any role to insert arbitrary rows.
drop policy if exists "profiles: insert by trigger" on public.profiles;
