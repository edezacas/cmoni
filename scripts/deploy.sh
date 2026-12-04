#!/bin/sh
# Tests, builds and publishes the app to Cloudflare (wrangler.jsonc).
# Needs CLOUDFLARE_API_TOKEN (a token of the cMoni account) in .env, which wrangler reads.
set -eu
cd "$(dirname "$0")/.."

if ! grep -Eq '^[[:space:]]*"account_id":[[:space:]]*"[0-9a-f]{32}"' wrangler.jsonc; then
  echo 'wrangler.jsonc has no account_id: set it to the cMoni account before deploying.' >&2
  exit 1
fi
if ! cat .env .env.local 2>/dev/null | grep -q '^VITE_DROPBOX_APP_KEY=.'; then
  echo 'Neither .env nor .env.local has VITE_DROPBOX_APP_KEY: the Dropbox backup would not work in this build.' >&2
  exit 1
fi

pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm dlx wrangler@4 deploy
