# Recipes

A personal recipe app with English and Finnish text. It runs in the browser on a desktop (for editing) and on an Android phone (for cooking), and it can be installed on the phone as an app (a PWA). Nutrition data comes from [Fineli](https://fineli.fi) (THL, CC BY 4.0).

- `apps/app` – the Expo / React Native web app (Expo Router)
- `apps/api` – the API: Hono, Zod, Drizzle and PostgreSQL, with Better Auth
- `packages/shared` – types, schemas, unit conversion and nutrition maths used by both

## Setup

You need Node 22.13 or newer, pnpm 10 and Docker Desktop.

1. `pnpm install`
2. `cp .env.example .env`, then fill in:
   - `BETTER_AUTH_SECRET`: a long random string
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your admin login (the password needs at least 10 characters)
3. `pnpm db:up` starts Postgres in Docker, with the databases `recipes` and `recipes_test`.
4. `pnpm --filter @recipes/api db:migrate` creates the tables.
5. `pnpm --filter @recipes/api seed:admin` creates your admin account. It is the only account; sign-up is turned off.

## Fineli data

Fineli blocks automated downloads, so download the open-data package yourself:

1. Open <https://fineli.fi/fineli/en/avoin-data> in your browser.
2. Download the package (a zip such as `Fineli_Rel20.zip`) and put it in `data/`. That folder is git-ignored.
3. Run `pnpm --filter @recipes/api import:fineli ../../data/Fineli_Rel20.zip` (the path is relative to `apps/api`).

Only basic foods are imported. Composite dishes such as apple pie are left out. Later updates go through **Admin → Fineli data → Sync with Fineli**, which asks for the same zip file and shows when the data was last synced.

## Development

- `pnpm dev` starts the API on port 3001 and Expo web on <http://localhost:8081>. Expo forwards `/api` to the API, so the app and the API share one origin.
- `pnpm test` runs all unit and API tests. The API tests use the `recipes_test` database.
- `pnpm e2e` runs the Playwright golden path. It builds the web app, serves it with the API on port 3101 against `recipes_test` (which it wipes and seeds), and drives it in a phone-sized Chromium. The first run also needs `pnpm exec playwright install chromium`.

## Preview (production build)

`pnpm preview` builds the web app (`expo export` plus a Workbox service worker) and serves it from the API on one origin at <http://localhost:3001>. This is the build that works offline: recipes you have opened stay readable without a connection.

## Testing on your Android phone over Wi-Fi

1. Find your PC's LAN address, e.g. `192.168.1.20` (run `ipconfig` and look for the IPv4 address).
2. In `.env`, add `TRUSTED_ORIGINS=http://192.168.1.20:3001` so the phone can sign in.
3. Run `pnpm preview`. If Windows asks, allow Node through the firewall on private networks.
4. On the phone, open `http://192.168.1.20:3001` in Chrome.

Installing the app, the service worker (offline use) and keeping the screen awake while cooking all need a secure origin. A plain `http://` LAN address doesn't count, so for local testing:

1. On the phone, open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`.
2. Enter `http://192.168.1.20:3001`, enable the flag, and restart Chrome.
3. Open the app again and choose **⋮ → Add to Home screen**.

Real HTTPS comes with hosting, which is decided later.
