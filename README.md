# cMoni

Personal finance SPA for tracking income, expenses, savings and investments, visualizing the monthly balance with charts, and managing your own banks and categories. Data lives in the cloud (Supabase/PostgreSQL) and each user can only access their own.

## Stack

| Layer | Technology |
|---|---|
| Framework | Vue 3 (Composition API, `<script setup>`) |
| Bundler | Vite 6 |
| Styling | Tailwind CSS 4 |
| Database | Supabase (PostgreSQL) |
| Authentication | Supabase Auth (email/password) |
| Charts | Chart.js 4 |
| Routing | Vue Router 5 (hash mode) |

## Prerequisites

- Node.js and [pnpm](https://pnpm.io) (version pinned in `package.json` → `packageManager`)
- A [Supabase](https://supabase.com) project (free tier is enough)

## Getting started

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to `.env` and fill in the values from your Supabase project (Project Settings > API):

   ```bash
   cp .env.example .env
   ```

   ```
   VITE_SUPABASE_URL=https://xxxxxxxxxxxxxxxxxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```

3. Apply the schema and migrations under `supabase/` to your Supabase project (SQL Editor or CLI), in order: `schema.sql` followed by each file in `supabase/migrations/`.

4. Start the dev server:

   ```bash
   pnpm dev
   ```

## Commands

```bash
pnpm dev         # Development server (localhost:5173)
pnpm build       # Production build → dist/
pnpm preview     # Preview the dist/ build locally
pnpm test        # Run the Vitest suite once
```

## File structure

```
src/
├── main.js                  # Entry point
├── App.vue                  # Layout: sidebar, router-view, toasts, visual auth guard
├── router.js                # Routes + beforeEach guard (redirects to /auth without a session)
├── supabase.js              # Supabase client (reads VITE_SUPABASE_URL / ANON_KEY)
├── db.js                    # Service layer: abstracts Supabase, maps camelCase↔snake_case
├── constants.js             # TYPES, PERIODICITIES, MONTHS
├── utils.js                 # fmt.currency, fmt.date, todayISO
├── recurrence.js            # Recurring transactions logic
├── composables/
│   ├── useAuth.js           # Reactive session singleton (user, loading, signIn/Out/Up)
│   └── useToast.js          # Reactive toast notifications singleton
├── components/
│   ├── AppModal.vue         # Generic modal with Teleport + CSS animation
│   ├── AppToast.vue         # Toast list with TransitionGroup
│   ├── TransactionForm.vue  # Reusable transaction form
│   └── RoleSwitcher.vue     # Role switcher (superadmin)
└── views/
    ├── AuthView.vue         # Login / Sign up
    ├── DashboardView.vue    # KPIs + Chart.js (bars + doughnut) + recent transactions
    ├── TransactionsView.vue # Filterable/sortable table + transaction CRUD
    ├── BanksView.vue        # Bank grid + CRUD
    ├── CategoriesView.vue   # Categories grouped by type + CRUD
    └── AdminView.vue        # Admin panel (role management)

supabase/
├── schema.sql                # Base schema: banks, categories, transactions
└── migrations/               # Incremental migrations (roles, security, recurrence, etc.)

scripts/
└── xlsx_to_cmoni.py          # Converts the personal finances Excel file into cMoni's import JSON
```

## Database (Supabase)

Main tables, all with `user_id uuid references auth.users` and **Row Level Security** enabled:

- `profiles` — id, email, roles (`user`/`superadmin`)
- `banks` — id, user_id, name, color
- `categories` — id, user_id, name, type (`ingreso|gasto|ahorro|inversion`)
- `transactions` — id, user_id, type, category_id, concept, amount, periodicity, date, bank_id, notes

The full schema and its evolution live in `supabase/schema.sql` and `supabase/migrations/`.

## Authentication flow

1. `supabase.auth.getSession()` in `useAuth.js` restores the session from `localStorage`.
2. `router.beforeEach` calls `getSession()` and redirects to `/auth` if there's no session.
3. After login, `App.vue` runs `seedInitialData()` (default banks and categories on first login).
4. `db.js` fetches the `user_id` on every write via `supabase.auth.getUser()`; RLS handles the rest.

## Conventions

- The app uses **camelCase** (`categoryId`, `bankId`); Supabase returns **snake_case** (`category_id`, `bank_id`). The translation happens in `db.js` (`txToApp` / `txToDB`).
- Views never call Supabase directly: they always go through `db.js`.
- Auth state is a **module-level singleton** in `useAuth.js` (no Pinia).
- Toasts are also a module-level singleton in `useToast.js`.

## Importing data from Excel

The personal finance history that predates cMoni lived in an Excel spreadsheet. `scripts/xlsx_to_cmoni.py` converts it into an importable JSON:

```bash
python3 scripts/xlsx_to_cmoni.py [year]
```

Generates `docs/cmoni_import.json` (defaults to year 2024).

## Deployment (Netlify)

- Build command: `pnpm build` (Netlify detects pnpm from `pnpm-lock.yaml` and `packageManager`)
- Publish directory: `dist`
- Hash-based routing (`#/route`) → no `netlify.toml` needed for redirects
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify → Environment variables
