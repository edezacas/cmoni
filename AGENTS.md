# cMoni — AGENTS.md

## Overview

SPA de finanzas personales: registra ingresos, gastos, ahorro e inversión, muestra el balance mensual con gráficas y gestiona bancos, categorías y conceptos propios. Los datos viven en Supabase y cada usuario solo ve los suyos. Sustituye a la hoja `docs/Finanzas_Personales_v3.xlsx`, de la que derivan categorías, bancos y conceptos. Objetivo: coste mínimo (free tier de Supabase + Netlify) y sin servidor propio.

## Stack

- Vue 3.5 (Composition API, `<script setup>`), Vue Router 5 en modo hash
- pnpm 11 (versión fijada en `packageManager`), Vite 6 (`base: './'`), Tailwind CSS 4 vía `@tailwindcss/vite`
- Supabase (`@supabase/supabase-js` 2): PostgreSQL con RLS + Auth email/contraseña
- Chart.js 4

## Commands

```bash
pnpm dev         # localhost:5173
pnpm build       # → dist/
pnpm preview     # sirve dist/
pnpm test        # Vitest (una pasada)
python3 scripts/xlsx_to_cmoni.py [año]   # Excel → docs/cmoni_import.json (requiere openpyxl)
```

Tests con Vitest junto al código (`src/*.test.js`); hoy solo cubren `recurrence.js`. No hay linter.

## Structure

- `src/db.js` — capa de servicio sobre Supabase, mapeo camelCase↔snake_case (`txToApp`/`txToDB`), `seedInitialData`, `exportData`/`importData`
- `src/recurrence.js` — `expandTransactions()`: expande movimientos recurrentes en ocurrencias virtuales por año/mes
- `src/composables/` — `useAuth` (sesión, roles, rol activo) y `useToast`, singletons de módulo (no Pinia)
- `src/views/` — Auth, Dashboard, Transactions, Banks, Categories, Admin (solo superadmin)
- `src/components/` — `AppModal`, `AppToast`, `TransactionForm`, `RoleSwitcher`
- `src/router.js` — rutas + guard de sesión y de rol admin
- `supabase/schema.sql` — schema base; `supabase/migrations/` — cambios incrementales numerados
- `scripts/` — conversión del Excel al JSON importable

## Gotchas

- Las vistas nunca llaman a Supabase directamente: siempre pasan por `db.js`. Cualquier columna nueva de `transactions` se añade en `txToApp` y en `txToDB`.
- `db.js` obtiene el `user_id` con `supabase.auth.getUser()` en cada escritura; el aislamiento entre usuarios lo garantiza RLS, así que toda tabla nueva necesita `user_id` y su política `*_own`.
- `getSession()` solo se llama una vez, en `useAuth.js`; el router espera a `sessionReady`. Llamarlo en otro sitio provoca contención del Web Lock de Supabase.
- Un movimiento recurrente es **un solo registro por serie** (`date`, `end_date`, `periodicity`, `periodicity_multiplier`, `repeats_annually`). Dashboard y Movimientos trabajan sobre la expansión de `expandTransactions()`; las ocurrencias comparten el `id` del registro original, así que editar o borrar una afecta a toda la serie.
- `schema.sql` no es solo el schema inicial: al final lleva `alter table` añadidos después. Para montar una base nueva se aplica `schema.sql` y luego cada migración en orden, a mano (SQL Editor). No hay Supabase CLI configurado.
- Los roles están en `profiles.roles` (array). Las rutas admin dependen del **rol activo** (`activeRole`, persistido en `localStorage`), no solo de tener el rol `superadmin`.
- Tras el login, `App.vue` ejecuta `seedInitialData()` (bancos y categorías por defecto si el usuario no tiene ninguno).
- Hash routing: Netlify no necesita `netlify.toml` para redirecciones. Variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env` (local, ver `.env.example`) o en Netlify → Environment variables.
- Supabase (plan gratuito) pausa el proyecto tras ~7 días sin actividad. `.github/workflows/supabase-keepalive.yml` lo evita con una consulta diaria; necesita los secrets `SUPABASE_URL` y `SUPABASE_ANON_KEY` en GitHub y solo se ejecuta desde la rama por defecto.
- pnpm 11 bloquea los scripts de instalación de las dependencias y falla si alguno está pendiente de aprobar. Las aprobadas van en `allowBuilds` de `pnpm-workspace.yaml` (hoy solo `esbuild`); al añadir una dependencia que lo necesite, `pnpm approve-builds <paquete>`.
- La `description` de `package.json` menciona Dexie.js, que ya no se usa.
