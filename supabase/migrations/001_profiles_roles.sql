-- ── Profiles & Roles ─────────────────────────────────────────────────────────
-- Each user has a profile with their email and a list of roles.
-- The trigger auto-creates a profile on user registration.

create table public.profiles (
  id         uuid references auth.users on delete cascade primary key,
  email      text not null,
  roles      text[] not null default array['user'],
  created_at timestamptz default now()
);

-- GIN index for efficient array queries
create index profiles_roles_idx on public.profiles using gin(roles);

-- ── RLS ───────────────────────────────────────────────────────────────────────

alter table public.profiles enable row level security;

-- SECURITY DEFINER: bypasses RLS to check the caller's roles without recursion
-- SET search_path = '' prevents search_path injection attacks
create or replace function public.is_superadmin()
returns boolean language sql security definer stable
set search_path = ''
as $$
  select 'superadmin' = any(
    select unnest(roles) from public.profiles where id = auth.uid()
  );
$$;

-- Any authenticated user can read all profiles (only email + roles, not sensitive)
create policy "profiles: read all authenticated"
  on public.profiles for select
  using (auth.role() = 'authenticated');

-- Only the own user or a superadmin can update roles
create policy "profiles: update own or superadmin"
  on public.profiles for update
  using (id = auth.uid() or public.is_superadmin());

-- No INSERT policy needed: handle_new_user runs as SECURITY DEFINER (postgres
-- role) which bypasses RLS entirely. A WITH CHECK (true) policy would allow
-- any role to insert arbitrary rows — intentionally omitted.

-- ── Trigger: auto-create profile on new user ─────────────────────────────────
-- SET search_path = '' prevents search_path injection attacks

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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
