# Recipes

Bilingual (EN/FI) recipe app. Local development setup:

1. `pnpm install`
2. `cp .env.example .env` and fill in the values
3. `pnpm db:up` — starts Postgres in Docker (databases `recipes` and `recipes_test`)
4. `pnpm test`

More steps are added as the app grows.
