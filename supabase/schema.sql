-- ═══════════════════════════════════════════════════════════
-- cMoni — Schema SQL
-- Ejecutar en: Supabase Dashboard > SQL Editor
-- ═══════════════════════════════════════════════════════════

-- ── Tablas ──────────────────────────────────────────────────

create table public.banks (
  id         bigserial     primary key,
  user_id    uuid          not null references auth.users(id) on delete cascade,
  name       text          not null,
  color      text          not null default '#6366f1',
  created_at timestamptz   not null default now()
);

create table public.categories (
  id         bigserial     primary key,
  user_id    uuid          not null references auth.users(id) on delete cascade,
  name       text          not null,
  type       text          not null,
  created_at timestamptz   not null default now(),
  constraint categories_type_check
    check (type in ('ingreso','gasto','ahorro','inversion'))
);

create table public.transactions (
  id          bigserial      primary key,
  user_id     uuid           not null references auth.users(id) on delete cascade,
  type        text           not null,
  category_id bigint         references public.categories(id) on delete set null,
  concept     text           not null,
  amount      numeric(12,2)  not null,
  periodicity text           not null,
  date        date           not null,
  bank_id     bigint         references public.banks(id) on delete set null,
  notes       text,
  created_at  timestamptz    not null default now(),
  constraint transactions_type_check
    check (type in ('ingreso','gasto','ahorro','inversion')),
  constraint transactions_periodicity_check
    check (periodicity in ('unico','diario','semanal','mensual','anual'))
);

-- ── Row Level Security ───────────────────────────────────────
-- Cada usuario solo puede leer y modificar sus propios datos.

alter table public.banks        enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;

create policy "banks_own"
  on public.banks for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "categories_own"
  on public.categories for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "transactions_own"
  on public.transactions for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── Índices de rendimiento ───────────────────────────────────

create index on public.transactions (user_id, date desc);
create index on public.transactions (category_id);
create index on public.transactions (bank_id);

-- ── Concepts ─────────────────────────────────────────────────

create table public.concepts (
  id          bigserial    primary key,
  user_id     uuid         not null references auth.users(id) on delete cascade,
  category_id bigint       not null references public.categories(id) on delete cascade,
  name        text         not null,
  created_at  timestamptz  not null default now(),
  constraint concepts_user_name_unique unique (user_id, name)
);

alter table public.concepts enable row level security;

create policy "concepts_own" on public.concepts for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index on public.concepts (user_id, category_id);

-- Add concept_id FK to transactions (nullable for legacy data)
alter table public.transactions
  add column concept_id bigint references public.concepts(id) on delete set null;

alter table public.transactions alter column concept drop not null;

-- Add periodicity_multiplier (run this migration on existing DB)
alter table public.transactions
  add column periodicity_multiplier integer not null default 1
  constraint transactions_periodicity_multiplier_check check (periodicity_multiplier >= 1);

-- Add end_date to support recurring transaction ranges (run this migration on existing DB)
alter table public.transactions
  add column end_date date;

-- Add is_series to distinguish series records (expand across months) from point-in-time records
-- Old data defaults to false (point-in-time). New recurring records set this to true.
alter table public.transactions
  add column is_series boolean not null default false;
