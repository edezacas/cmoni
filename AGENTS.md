# cMoni — AGENTS.md

## Overview

PWA de finanzas personales: registra ingresos, gastos, ahorro e inversión, muestra el balance mensual con gráficas y gestiona bancos, categorías y conceptos propios. No tiene servidor: los datos viven en el navegador de cada dispositivo, un solo usuario por dispositivo, y se copian al Dropbox del usuario. Sustituye a la hoja `docs/Finanzas_Personales_v3.xlsx`, de la que derivan categorías, bancos y conceptos. Vive en https://app.cmoni.workers.dev.

## Stack

- Vue 3.5 (Composition API, `<script setup>`), Vue Router 5 en modo hash
- pnpm 11 (versión fijada en `packageManager`), Vite 6, Tailwind CSS 4 vía `@tailwindcss/vite`
- SQLite en WebAssembly (`@sqlite.org/sqlite-wasm`) guardado en OPFS; el fichero de la base de datos es todo el estado de la app
- `vite-plugin-pwa` (manifest y service worker), Chart.js 4
- Cloudflare Workers, solo ficheros estáticos (`wrangler.jsonc`)

## Commands

```bash
pnpm dev         # localhost:5173
pnpm build       # → dist/
pnpm preview     # sirve dist/ (el service worker solo existe en el build)
pnpm test        # Vitest (una pasada)
pnpm run deploy  # scripts/deploy.sh: tests, build y publicación en Cloudflare
python3 scripts/xlsx_to_cmoni.py [año]   # Excel → docs/cmoni_import.json (requiere openpyxl)
```

Tests con Vitest junto al código (`*.test.js`); cubren `recurrence.js`, `summary.js`, `theme.js`, `utils.js` y `src/data/`. No hay linter.

## Structure

- `src/data/` — la capa de datos, sin Vue: `database.js` (schema y migraciones), `repository.js` (lecturas y escrituras, mapeo camelCase↔snake_case), `backup.js` (copia y restauración del fichero), `dropbox.js`, `backupService.js` (cuándo copiar, conflictos, avisos) y `dbWorker.js` (el worker dueño de la base de datos)
- `src/db.js` — lo que usan las vistas: habla con el worker y avisa al servicio de copia tras cada escritura
- `src/recurrence.js` — `expandTransactions()`: expande movimientos recurrentes en ocurrencias virtuales por año/mes
- `src/summary.js` — cálculos del Resumen, Movimientos y Fijos sin Vue (totales, fijos que vienen, agrupar por día, búsqueda, `parseAmount`)
- `src/theme.js` — preferencia de tema (Automático, Claro, Oscuro); `useTheme` la aplica como `data-theme` en `<html>`
- `src/composables/` — `useBackup`, `useToast`, `useConfirm`, `useTransactionSheet` y `useTheme`, singletons de módulo (no Pinia)
- `src/views/` — Dashboard (Resumen), Transactions, Fixed, More, Banks, Categories, Backup; `src/components/` — `AppModal` (panel inferior en móvil), `TransactionSheet` (añadir, editar y borrar un movimiento desde cualquier vista), `TransactionForm`, `ConfirmDialog`, `MonthNav`, `SyncStatus`, `AppIcon`, `AppToast`
- `DESIGN.md` — el sistema visual (colores, tipografía, componentes); `PRODUCT.md` — para quién es y qué debe responder
- `docs/decisions/` — decisiones tomadas y por qué; leerlas antes de cambiar datos, copia o despliegue

## Gotchas

- No añadir backend, analítica ni llamadas remotas, salvo al Dropbox del propio usuario.
- Las vistas nunca tocan la base de datos: siempre pasan por `db.js`. El código de `src/data/` es síncrono y solo corre dentro del worker (OPFS no permite otra cosa); los tests lo ejecutan en Node sobre bases de datos en memoria.
- Una escritura nueva se añade en `repository.js` y se expone en `db.js` con `write(...)`; si no, el cambio no se copia a Dropbox. Cualquier columna nueva de `transactions` se añade en `columns`, `txToApp` y `txToDB`.
- Un cambio de schema necesita una migración en `openAppDatabase` y subir `schemaVersion`: las copias antiguas y los dispositivos que actualizan tarde traen ficheros viejos.
- La app solo puede estar abierta en una pestaña por navegador (bloqueo exclusivo de `opfs-sahpool`); la segunda muestra un mensaje.
- Un movimiento recurrente es **un solo registro por serie** (`date`, `end_date`, `periodicity`, `periodicity_multiplier`, `repeats_annually`). Dashboard y Movimientos trabajan sobre la expansión de `expandTransactions()`; las ocurrencias comparten el `id` del registro original. Para cambiar o borrar solo una, su fecha se añade a `skipped_dates` de la serie (y, si se edita, se crea un movimiento único); «desde esta» cierra la serie con `end_date`.
- Un sueldo se cobra en un mes y se gasta en el siguiente: `ingreso` va por la fecha y `disponible`/`left` salen de `periodTotals()`. Lo decide `spent_next_month` de la categoría, no su nombre (ver `docs/decisions/data/salary-is-spent-the-next-month.md`).
- La copia automática es un único fichero en Dropbox (`cmoni.db.gz`) y nunca reemplaza uno que no subió este dispositivo: se detiene y pregunta. Su estado (sesión, revisión, pendiente) está en `localStorage`, no en la base de datos, para que restaurar no traiga una sesión vieja.
- Funciona sin conexión: el service worker guarda la app entera. Un despliegue llega a un dispositivo cuando la app se abre con conexión; muestra «Hay una versión nueva» y no recarga sola. Un despliegue debe seguir funcionando con los datos que dejó una versión anterior.
- El tema se guarda en `localStorage` (`cmoni.theme`), no en la base de datos, para que restaurar una copia no lo cambie. Un script en línea de `index.html` lo aplica antes de pintar para que el modo oscuro no parpadee en claro: si cambian la clave o los colores de `src/theme.js`, hay que cambiarlos también allí.
- La dirección no puede cambiar: los datos de cada navegador y el retorno de Dropbox (`/dropbox`) están atados a ella. No renombrar el worker ni activar preview URLs.
- `wrangler.jsonc` fija el `account_id` de la cuenta de cMoni y no debe quitarse: otra cuenta del usuario tiene un worker con el mismo nombre (`app`). `scripts/deploy.sh` se niega a desplegar sin él.
- La clave de la app de Dropbox va en `.env` como `VITE_DROPBOX_APP_KEY` y, para desplegar, el token de la cuenta de Cloudflare como `CLOUDFLARE_API_TOKEN` (ver `.env.example`). Sin la primera la copia a Dropbox no aparece.
- pnpm 11 bloquea los scripts de instalación de las dependencias y falla si alguno está pendiente de aprobar. Las aprobadas van en `allowBuilds` de `pnpm-workspace.yaml`; al añadir una dependencia que lo necesite, `pnpm approve-builds <paquete>`.
- `.gitignore` excluye `docs/` (salvo `docs/decisions/`) y `scripts/` (salvo `deploy.sh`): contienen datos personales.
