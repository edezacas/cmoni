-- ═══════════════════════════════════════════════════════════
-- Migration 006: Tighten RLS on profiles
--
-- 1. UPDATE: the previous policy let any user update their own row
--    (id = auth.uid()) with no column restriction, so anyone could
--    self-assign the 'superadmin' role. The app only updates profiles
--    from the admin panel (db.admin.updateUserRoles), so restrict
--    UPDATE to superadmins.
-- 2. SELECT: any authenticated user could read every profile (emails).
--    Now each user reads only their own; superadmins read all.
--
-- is_superadmin() is SECURITY DEFINER, so calling it from these
-- policies does not recurse into profiles' RLS.
-- ═══════════════════════════════════════════════════════════

BEGIN;

drop policy if exists "profiles: update own or superadmin" on public.profiles;

create policy "profiles: update by superadmin"
  on public.profiles for update
  to authenticated
  using (public.is_superadmin())
  with check (public.is_superadmin());

drop policy if exists "profiles: read all authenticated" on public.profiles;

create policy "profiles: read own or superadmin"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or public.is_superadmin());

COMMIT;
