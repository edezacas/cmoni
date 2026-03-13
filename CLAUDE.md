# cMoni — CLAUDE.md

## What

**cMoni** es una SPA de finanzas personales que permite registrar ingresos, gastos, ahorro e inversión, visualizar el balance mensual con gráficas y gestionar bancos y categorías propias. Los datos viven en la nube (Supabase/PostgreSQL) y cada usuario accede únicamente a los suyos.

---

## Why

Digitalizar y centralizar el seguimiento de finanzas personales que antes se gestionaba en una hoja Excel (`docs/Finanzas_Personales_v3.xlsx`). La estructura de categorías, bancos y conceptos de la app deriva directamente de ese archivo.

Requisitos clave que guiaron las decisiones:
- **Coste mínimo**: free tier de Supabase + Netlify
- **Multi-dispositivo**: los datos en la nube sincronizan entre equipos
- **Sin mantenimiento de servidor**: arquitectura serverless/BaaS
- **Escalable**: base preparada para añadir más usuarios o funcionalidades

---

## How

### Stack

| Capa | Tecnología | Motivo |
|---|---|---|
| Framework | **Vue 3** (Composition API, `<script setup>`) | Ecosistema maduro, escalable, Vite nativo |
| Bundler | **Vite 6** | Build rápido, `base: './'` para paths relativos |
| Base de datos | **Supabase** (PostgreSQL) | Free tier, auth incluida, RLS por usuario |
| Autenticación | **Supabase Auth** (email/contraseña) | Sin servidor propio, JWT automático |
| Gráficas | **Chart.js 4** | Ligero, sin dependencias extra |
| Routing | **Vue Router 5** (hash mode) | Compatible con Netlify sin configuración extra |

### Estructura de archivos

```
src/
├── main.js                  # Punto de entrada
├── App.vue                  # Layout: sidebar, router-view, toasts, auth guard visual
├── router.js                # Rutas + beforeEach guard (redirige a /auth sin sesión)
├── supabase.js              # Cliente Supabase (lee VITE_SUPABASE_URL / ANON_KEY)
├── db.js                    # Capa de servicio: abstrae Supabase, mapea camelCase↔snake_case
├── constants.js             # TYPES, PERIODICITIES, MONTHS
├── utils.js                 # fmt.currency, fmt.date, todayISO
├── composables/
│   ├── useAuth.js           # Singleton reactivo de sesión (user, loading, signIn/Out/Up)
│   └── useToast.js          # Singleton reactivo de notificaciones toast
├── components/
│   ├── AppModal.vue         # Modal genérico con Teleport + animación CSS
│   ├── AppToast.vue         # Lista de toasts con TransitionGroup
│   └── TransactionForm.vue  # Formulario reutilizable de movimientos
└── views/
    ├── AuthView.vue         # Login / Registro
    ├── DashboardView.vue    # KPIs + Chart.js (barras + doughnut) + últimos movimientos
    ├── TransactionsView.vue # Tabla filtrable/ordenable + CRUD de movimientos
    ├── BanksView.vue        # Grid de bancos + CRUD
    └── CategoriesView.vue   # Categorías agrupadas por tipo + CRUD
```

### Base de datos (Supabase)

Tres tablas, todas con `user_id uuid references auth.users` y **Row Level Security** activada:

- `banks` — id, user_id, name, color
- `categories` — id, user_id, name, type (`ingreso|gasto|ahorro|inversion`)
- `transactions` — id, user_id, type, category_id, concept, amount, periodicity, date, bank_id, notes

El schema completo está en `supabase/schema.sql`.

### Flujo de autenticación

1. `supabase.auth.getSession()` en `useAuth.js` restaura la sesión desde `localStorage`
2. `router.beforeEach` llama a `getSession()` y redirige a `/auth` si no hay sesión
3. Tras login, `App.vue` ejecuta `seedInitialData()` (bancos y categorías por defecto si es la primera vez)
4. `db.js` obtiene el `user_id` en cada escritura via `supabase.auth.getUser()`; RLS hace el resto

### Convenciones

- La app usa **camelCase** (`categoryId`, `bankId`); Supabase devuelve **snake_case** (`category_id`, `bank_id`). La traducción ocurre en `db.js` (`txToApp` / `txToDB`).
- Las vistas no llaman a Supabase directamente: siempre pasan por `db.js`.
- El estado de auth es un **singleton de módulo** en `useAuth.js` (no Pinia); si el estado global crece, migrar a Pinia.
- Los toasts también son un singleton de módulo en `useToast.js`.

### Variables de entorno

```
VITE_SUPABASE_URL       # Project URL de Supabase
VITE_SUPABASE_ANON_KEY  # anon/public key de Supabase
```

Locales en `.env` (ignorado por git). En producción, configurar en Netlify → Environment variables.

### Comandos

```bash
npm run dev      # Desarrollo (localhost:5173)
npm run build    # Build de producción → dist/
npm run preview  # Previsualizar dist/ localmente
```

### Deploy (Netlify)

- Build command: `npm run build`
- Publish directory: `dist`
- Hash routing (`#/ruta`) → no necesita `netlify.toml` para redirecciones
