# cMoni

Personal finance PWA for tracking income, expenses, savings and investments, visualizing the monthly balance with charts, and managing your own banks and categories. It has no server: the data lives in the browser of each device and is backed up to the user's own Dropbox.

## Stack

| Layer | Technology |
|---|---|
| Framework | Vue 3 (Composition API, `<script setup>`) |
| Bundler | Vite 6 |
| Styling | Tailwind CSS 4 |
| Database | SQLite in WebAssembly, stored in the browser (OPFS) |
| Backup | Dropbox (the user's own account), or a file |
| Offline and install | `vite-plugin-pwa` |
| Charts | Chart.js 4 |
| Fonts | Atkinson Hyperlegible Next and Mono, bundled with the app |
| Routing | Vue Router 5 (hash mode) |
| Hosting | Cloudflare Workers (static files) |

## Prerequisites

- Node.js and [pnpm](https://pnpm.io) (version pinned in `package.json` → `packageManager`)
- For the Dropbox backup: a Dropbox app (Scoped access, App folder, permissions `files.content.write` and `files.content.read`) with the redirect URI `https://app.cmoni.workers.dev/dropbox` (and `http://localhost:5173/dropbox` to try it locally)

## Getting started

```bash
pnpm install
cp .env.example .env   # then set VITE_DROPBOX_APP_KEY; optional, only the Dropbox backup needs it
pnpm dev
```

## Commands

```bash
pnpm dev         # Development server (localhost:5173)
pnpm build       # Production build → dist/
pnpm preview     # Preview the dist/ build locally (the service worker only exists in the build)
pnpm test        # Run the Vitest suite once
pnpm run deploy  # Test, build and publish to Cloudflare
```

## File structure

```
src/
├── main.js                  # Entry point
├── App.vue                  # Layout: bottom bar on mobile, sidebar on desktop, transaction sheet, toasts, backup warning, update notice
├── router.js                # Routes
├── db.js                    # What the views use: talks to the database worker
├── constants.js             # TYPES, PERIODICITIES, MONTHS
├── utils.js                 # fmt (currency, amount, date, ago), todayISO
├── recurrence.js            # Recurring transactions logic
├── summary.js               # Totals, upcoming fixed charges, day grouping, search
├── theme.js                 # Theme preference: automatic, light or dark
├── data/
│   ├── database.js          # Schema and migrations
│   ├── repository.js        # Reads and writes, camelCase↔snake_case
│   ├── backup.js            # Snapshot and restore of the database file
│   ├── dropbox.js           # Dropbox HTTP API (sign-in with PKCE, upload, download, list)
│   ├── backupService.js     # When to back up, conflicts between devices, warnings
│   └── dbWorker.js          # The worker that owns the database
├── composables/
│   ├── useBackup.js         # Reactive state of the backup service
│   ├── useToast.js          # Toast notifications, with an optional action such as undo
│   ├── useConfirm.js        # Confirmation dialog
│   ├── useTheme.js          # Applies the chosen theme to the page
│   └── useTransactionSheet.js # Open add, edit or delete from any view
├── components/              # AppModal, TransactionSheet, TransactionForm, ConfirmDialog, MonthNav, SyncStatus, AppIcon, AppToast
└── views/                   # Dashboard, Transactions, Fixed, More, Banks, Categories, Backup

DESIGN.md                    # Visual system: colours, type, components
PRODUCT.md                   # Who it is for and what it must answer
docs/decisions/              # Decisions taken, and why
scripts/deploy.sh            # Test, build and publish
```

## Data

One SQLite file in the browser's private file system holds everything: `banks`, `categories`, `concepts` and `transactions`. There are no accounts: whoever opens the app in that browser sees the data. The app can be open in only one tab per browser.

Nothing syncs between devices. Data moves by restoring a backup, which replaces everything on the device.

## Backup

- **Automatic:** once Dropbox is connected, the app keeps a single file there, `cmoni.db.gz`, and replaces it after each change.
- **Separate copies:** "Guardar copia aparte" saves `cmoni-YYYY-MM-DD.db.gz`, which the app never touches again.
- **Two devices:** if the file in Dropbox is not the one this device last uploaded, the automatic backup stops and asks whether to restore that file or replace it.
- **File:** a backup can also be saved to, and restored from, a file.
- **From the Supabase version:** "Importar fichero .json" reads the export that version produced.

## Importing data from Excel

The personal finance history that predates cMoni lived in an Excel spreadsheet. `scripts/xlsx_to_cmoni.py` converts it into an importable JSON:

```bash
python3 scripts/xlsx_to_cmoni.py [year]
```

Generates `docs/cmoni_import.json` (defaults to year 2024).

## Deployment (Cloudflare Workers)

The app is served as static files at https://app.cmoni.workers.dev. The address must not change: each browser's data and the Dropbox sign-in are tied to it.

1. Once: put an API token of the cMoni Cloudflare account in `.env` as `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers").
2. `pnpm run deploy`.

A deploy reaches a device the next time the app is opened online; it then shows "Hay una versión nueva" and waits for the user.
