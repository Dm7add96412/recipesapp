# Recipe App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a bilingual (English/Finnish) recipe web app (installable as a PWA). Recipes get nutrition calculated from Fineli and custom products, rich filters, an admin editor, copy-prompt recipe import/translation and a manual Fineli sync. Everything runs locally for development.

**Architecture:** A pnpm monorepo with three packages:
- `packages/shared`: Zod schemas plus the pure domain logic (units, nutrition, localized text, prompts). Both the app and the API use it.
- `apps/api`: a Hono server on Node, with Drizzle over Postgres (Docker) and Better Auth.
- `apps/app`: an Expo Router app targeting web first.

The app talks to the API on the same origin under `/api`. In development, Metro proxies `/api` to the API; in preview, the API serves the web build itself.

**Tech Stack:**

| Area | Tools |
|---|---|
| Language and repo | TypeScript (strict), Node 22 LTS, pnpm workspaces |
| Tests | Vitest (shared, api), jest-expo + @testing-library/react-native (app), Playwright (one end-to-end path) |
| API | Hono + @hono/node-server |
| Database | Drizzle ORM + drizzle-kit, `postgres` (postgres-js) driver, PostgreSQL 17 in Docker with `pg_trgm` + `unaccent` |
| Auth | Better Auth (email + password, Drizzle adapter) |
| Fineli package parsing | fflate (unzip) + papaparse (CSV) |
| App | Expo (latest stable SDK), Expo Router, NativeWind, react-native-reusables |
| Data fetching and offline | TanStack Query + `@tanstack/query-async-storage-persister` with idb-keyval storage |
| Translations and fonts | i18next + react-i18next, `@expo-google-fonts/libre-baskerville` |
| PWA | workbox-cli |

**Spec:** `docs/superpowers/specs/2026-12-07-recipe-app-design.md`. Read it before starting any task.

## Global Constraints

- **Cost:** $0. No paid services, no external AI or translation APIs, and the app makes no external network calls except Fineli (sync only, optional).
- **Hosting is out of scope.** Local development only. Keep the Hono app setup (`createApp`) free of Node-specific code so another runtime can be added later.
- **One origin:** every API route lives under `/api`.
- **Units:**
  - Metric only: `g`, `kg`, `ml`, `dl`, `l`, `tsp`, `tbsp`, plus named portions.
  - Fixed volumes: tsp = 5 ml, tbsp = 15 ml, dl = 100 ml, l = 1000 ml.
  - No cups, oz, lb or °F anywhere, including the import prompt.
- **Languages:** `en` and `fi`, with `en` as the default. Every UI string lives in `apps/app/src/locales/{en,fi}.json`. Recipe texts are `LocalizedText` (`{ en?: string; fi?: string }`, at least one non-empty).
  - Finnish unit labels: tl, rkl, dl, ml, l, g, kg.
  - English unit labels: tsp, tbsp, dl, ml, l, g, kg.
  - Finnish number formatting uses a decimal comma.
- **Nutrition:**
  - Always calculated by code from per-100 g values. A missing value is never counted as 0.
  - Incomplete nutrients are shown as "≥ X" with an "incomplete" marker.
  - A filter on a nutrient only matches recipes where that nutrient is complete.
- **Attribution text** (footer, both languages, exact wording to be verified from the Fineli package in Task 12):
  - en: "Nutrition data: Fineli, Finnish Institute for Health and Welfare (THL), CC BY 4.0"
  - fi: "Ravintosisältötiedot: Fineli, Terveyden ja hyvinvoinnin laitos (THL), CC BY 4.0"
- **Look:**
  - Static. No page-flip animation and no animation on recipe pages.
  - At most two web font files: Libre Baskerville Regular and Bold.
  - Parchment `#F3E9D2`, ink `#3B2A1A`, rule/accent `#8B3A2B`.
- **Equipment enum:** `oven`, `microwave`, `stovetop`, `blender`. An empty list means "no cooking".
- **Category enum:** `breakfast`, `main`, `side`, `dessert`, `snack`, `drink`, `baking`, `other`.
- **Single admin**, created by a seed script. Sign-up is disabled in the running app.

## Review Focus

These are inputs the spec implies but no headline test covers. Each one has a pinned test in the task named.

1. **Finnish decimal commas and Latin-1 text in the Fineli CSVs.** Expected: "12,5" parses as 12.5 and "Mustikka, pakaste" keeps its ä/ö intact, not garbled. Test in Task 12.
2. **Amounts typed the Finnish way** ("1,5", "½", "1/2") in the editor. Expected: they parse to 1.5 / 0.5 / 0.5, and junk ("abc") is rejected, not saved as NaN. Test in Task 2.
3. **Scaling servings produces long decimals** (0.3333 tsp, 166.666 g). Expected: tidy display ("⅓ tl" is not required; "0,3 tl" / "167 g" is fine) in the reader's locale. Test in Task 2.
4. **Deleting a custom product that a recipe uses.** Expected: refused with a clear message (409), not a cascade that silently changes recipes. Test in Task 8.
5. **Imported JSON with a non-metric or unknown unit** ("cup", "ripaus", "pinch"). Expected: the line is kept with its original text, marked "needs attention" in the draft, and nothing crashes. Test in Task 5 (normalizer) and Task 21 (draft).

---

## File Structure

```
package.json, pnpm-workspace.yaml, tsconfig.base.json, .gitignore, .env.example, README.md
docker-compose.yml, docker/init-test-db.sql
packages/shared/
  src/index.ts           re-exports
  src/localized.ts       Lang, LocalizedText, pickText, missingLangs
  src/units.ts           units, conversion, parseAmount, formatAmount, normalizeUnit
  src/nutrition.ts       NUTRIENTS, calculateNutrition
  src/schemas/domain.ts  equipment, category, recipe/food/group input schemas
  src/schemas/api.ts     response schemas (FoodSummary, RecipeDetail, RecipeSummary, FineliSyncRecord)
  src/schemas/filter.ts  recipeFilterSchema, toFilterQuery, fromFilterQuery
  src/importJson.ts      importedRecipeSchema, extractJson, parseImportedRecipe
  src/prompts.ts         buildImportPrompt, buildTranslationPrompt, recipe text extract/apply
  test/*.test.ts
apps/api/
  drizzle.config.ts
  src/db/schema.ts, src/db/client.ts, drizzle/ (migrations)
  src/app.ts             createApp(deps)
  src/server.ts          Node entry (also serves web dist in preview)
  src/auth.ts            createAuth
  src/middleware/requireAdmin.ts
  src/services/foods.ts, search.ts, groups.ts, recipes.ts, recipeQuery.ts
  src/fineli/parse.ts, src/fineli/importer.ts, src/fineli/FORMAT.md
  src/routes/foods.ts, groups.ts, recipes.ts, fineli.ts, importMatch.ts
  scripts/seed-admin.ts, scripts/import-fineli.ts
  test/helpers.ts, test/globalSetup.ts, test/*.test.ts, test/fixtures/fineli/
apps/app/
  app/_layout.tsx, index.tsx, login.tsx, recipes/[slug].tsx, +html.tsx
  app/admin/_layout.tsx, index.tsx, import.tsx, groups.tsx
  app/admin/recipes/new.tsx, app/admin/recipes/[id].tsx
  app/admin/products/index.tsx, app/admin/products/[id].tsx
  src/lib/api.ts, query.ts, i18n.ts, auth.ts, useWakeLock.ts
  src/locales/en.json, fi.json
  src/components/...     (named per task)
  metro.config.js, tailwind.config.js, workbox-config.js, public/manifest.json
e2e/golden-path.spec.ts
```

---

## Phase 1: Foundation and shared logic

### Task 1: Monorepo scaffold and localized text

**Files:**
- Create: root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`, `.env.example`, `README.md`, `docker-compose.yml`, `docker/init-test-db.sql`
- Create: `packages/shared/package.json`, `tsconfig.json`, `vitest.config.ts`, `src/index.ts`, `src/localized.ts`
- Test: `packages/shared/test/localized.test.ts`

**Interfaces:**
- Produces:
  - `type Lang = 'en' | 'fi'`
  - `const LANGS: readonly Lang[]`
  - `const DEFAULT_LANG: Lang = 'en'`
  - `type LocalizedText = { en?: string; fi?: string }`
  - `localizedTextSchema` (Zod): trims, turns empty strings into `undefined`, and needs at least one language
  - `optionalLocalizedTextSchema`: same, but an all-empty value becomes `undefined`
  - `pickText(t: LocalizedText | undefined, lang: Lang): { text: string; lang: Lang; isFallback: boolean } | null`
  - `missingLangs(t: LocalizedText | undefined): Lang[]`

- [ ] **Step 1: Initialize the repo**
  - Run `git init` and add a `.gitignore` covering `node_modules`, `dist`, `.env`, `data/`, `.expo`, `web-build`, `playwright-report`.
  - Root `package.json` scripts: `test` (`pnpm -r test`), `db:up` (`docker compose up -d`), `dev` (runs api and app in parallel via `pnpm -r --parallel dev`).
  - `docker-compose.yml`:
    - service `db` uses image `postgres:17`, port `5432:5432`
    - env `POSTGRES_USER=recipes`, `POSTGRES_PASSWORD=recipes`, `POSTGRES_DB=recipes`
    - a healthcheck with `pg_isready`
    - a named volume
    - `./docker/init-test-db.sql` mounted into `/docker-entrypoint-initdb.d/`, which creates database `recipes_test`
  - `.env.example`:
    - `DATABASE_URL=postgres://recipes:recipes@localhost:5432/recipes`
    - `TEST_DATABASE_URL=postgres://recipes:recipes@localhost:5432/recipes_test`
    - `BETTER_AUTH_SECRET=change-me`
    - `BETTER_AUTH_URL=http://localhost:8081`
    - `ADMIN_EMAIL=`, `ADMIN_PASSWORD=`
    - `API_PORT=3001`

- [ ] **Step 2: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { localizedTextSchema, pickText, missingLangs } from '../src/localized';

describe('localizedTextSchema', () => {
  it('trims and drops empty languages', () => {
    expect(localizedTextSchema.parse({ en: '  Pancakes ', fi: '  ' })).toEqual({ en: 'Pancakes' });
  });
  it('rejects when both languages are empty', () => {
    expect(localizedTextSchema.safeParse({ en: '', fi: ' ' }).success).toBe(false);
  });
});

describe('pickText', () => {
  it('returns the requested language', () => {
    expect(pickText({ en: 'Egg', fi: 'Kananmuna' }, 'fi')).toEqual({ text: 'Kananmuna', lang: 'fi', isFallback: false });
  });
  it('falls back to the other language and says so', () => {
    expect(pickText({ fi: 'Kananmuna' }, 'en')).toEqual({ text: 'Kananmuna', lang: 'fi', isFallback: true });
  });
  it('returns null for undefined', () => {
    expect(pickText(undefined, 'en')).toBeNull();
  });
});

describe('missingLangs', () => {
  it('lists languages without text', () => {
    expect(missingLangs({ en: 'Egg' })).toEqual(['fi']);
    expect(missingLangs({ en: 'Egg', fi: 'Muna' })).toEqual([]);
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `pnpm --filter @recipes/shared test`
Expected: FAIL (module `../src/localized` not found).

- [ ] **Step 4: Implement `src/localized.ts` and re-export it from `src/index.ts`**

Name the package `@recipes/shared` and consume it as TypeScript source (`"main": "src/index.ts"`), so there is no build step.

- [ ] **Step 5: Run tests and start the database**

Run: `pnpm --filter @recipes/shared test`, then `pnpm db:up`, then `docker compose exec db psql -U recipes -c '\l'`
Expected: the tests PASS, and both `recipes` and `recipes_test` are listed.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold monorepo, docker postgres, localized text"
```

### Task 2: Units, amount parsing and formatting

**Files:**
- Create: `packages/shared/src/units.ts`
- Test: `packages/shared/test/units.test.ts`

**Interfaces:**
- Consumes: `LocalizedText`, `Lang` (Task 1)
- Produces:
  - `type VolumeUnit = 'ml' | 'dl' | 'l' | 'tsp' | 'tbsp'`
  - `type MassUnit = 'g' | 'kg'`
  - `type Unit = MassUnit | VolumeUnit | 'portion'`
  - `const ML_PER: Record<VolumeUnit, number> = { ml: 1, dl: 100, l: 1000, tsp: 5, tbsp: 15 }`
  - `interface Portion { key: string; label: LocalizedText; grams: number }`
  - `interface ConversionInfo { gramsPerDl: number | null; portions: Portion[] }`
  - `interface Quantity { amount: number; unit: Unit; portionKey?: string }`
  - `toGrams(q: Quantity, info: ConversionInfo): number | null`
  - `convertQuantity(q: Quantity, target: { unit: Unit; portionKey?: string }, info: ConversionInfo): Quantity | null`
  - `availableUnits(q: Quantity, info: ConversionInfo): Array<{ unit: Unit; portionKey?: string }>`: every target reachable from `q`, including its own unit
  - `parseAmount(input: string): number | null`
  - `formatAmount(amount: number, unit: Unit, lang: Lang): string`: number only, no unit label
  - `unitLabel(unit: Unit, lang: Lang, portion?: Portion): string`
  - `normalizeUnit(raw: string | null | undefined): { unit: Exclude<Unit,'portion'> } | { unit: 'portion'; hint: string } | null`

- [ ] **Step 1: Write the failing tests**

```ts
const egg: ConversionInfo = { gramsPerDl: null, portions: [{ key: 'medium', label: { en: 'medium egg', fi: 'keskikokoinen muna' }, grams: 55 }] };
const flour: ConversionInfo = { gramsPerDl: 60, portions: [] };
const none: ConversionInfo = { gramsPerDl: null, portions: [] };

it('converts volume to volume without density', () => {
  expect(convertQuantity({ amount: 2, unit: 'tbsp' }, { unit: 'ml' }, none)).toEqual({ amount: 30, unit: 'ml' });
  expect(convertQuantity({ amount: 1.5, unit: 'dl' }, { unit: 'tsp' }, none)).toEqual({ amount: 30, unit: 'tsp' });
});
it('converts volume to grams only with gramsPerDl', () => {
  expect(toGrams({ amount: 2, unit: 'tbsp' }, flour)).toBe(18);
  expect(toGrams({ amount: 2, unit: 'tbsp' }, none)).toBeNull();
});
it('converts portions to grams', () => {
  expect(toGrams({ amount: 2, unit: 'portion', portionKey: 'medium' }, egg)).toBe(110);
  expect(toGrams({ amount: 1, unit: 'portion', portionKey: 'missing' }, egg)).toBeNull();
});
it('converts kg to g', () => { expect(toGrams({ amount: 0.2, unit: 'kg' }, none)).toBe(200); });
it('offers only reachable units', () => {
  const units = availableUnits({ amount: 2, unit: 'tbsp' }, none).map(u => u.unit);
  expect(units).toEqual(expect.arrayContaining(['tbsp', 'tsp', 'ml', 'dl', 'l']));
  expect(units).not.toContain('g');
  expect(availableUnits({ amount: 2, unit: 'tbsp' }, flour).map(u => u.unit)).toContain('g');
});
it('parses Finnish and fraction amounts (Review Focus 2)', () => {
  expect(parseAmount('1,5')).toBe(1.5);
  expect(parseAmount('1.5')).toBe(1.5);
  expect(parseAmount('½')).toBe(0.5);
  expect(parseAmount('1/2')).toBe(0.5);
  expect(parseAmount('1 1/2')).toBe(1.5);
  expect(parseAmount('abc')).toBeNull();
  expect(parseAmount('')).toBeNull();
  expect(parseAmount('-1')).toBeNull();
});
it('formats tidily per locale (Review Focus 3)', () => {
  expect(formatAmount(166.666, 'g', 'en')).toBe('167');
  expect(formatAmount(2.25, 'g', 'en')).toBe('2.3');
  expect(formatAmount(0.3333, 'tsp', 'fi')).toBe('0,3');
  expect(formatAmount(1.5, 'dl', 'fi')).toBe('1,5');
  expect(formatAmount(2, 'tbsp', 'en')).toBe('2');
});
it('labels units per language', () => {
  expect(unitLabel('tsp', 'fi')).toBe('tl');
  expect(unitLabel('tbsp', 'fi')).toBe('rkl');
  expect(unitLabel('tbsp', 'en')).toBe('tbsp');
});
it('normalizes unit aliases and rejects non-metric units', () => {
  expect(normalizeUnit('rkl')).toEqual({ unit: 'tbsp' });
  expect(normalizeUnit('TL')).toEqual({ unit: 'tsp' });
  expect(normalizeUnit('grammaa')).toEqual({ unit: 'g' });
  expect(normalizeUnit('kpl')).toEqual({ unit: 'portion', hint: 'kpl' });
  expect(normalizeUnit('cup')).toBeNull();
  expect(normalizeUnit('ripaus')).toBeNull();
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @recipes/shared test units`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/units.ts`**

- **Formatting:**
  - `g` and `ml`: ≥ 10 shows an integer, < 10 shows one decimal.
  - Every other unit: at most one decimal, with trailing `.0` dropped.
  - Use `Intl.NumberFormat(lang === 'fi' ? 'fi-FI' : 'en-GB')`.
- **Alias table for `normalizeUnit`** (case-insensitive, trimmed, trailing `.` removed):
  - g/gramma/grammaa/gram/grams → g
  - kg
  - ml
  - dl
  - l/litra
  - tl/tsp/teelusikka → tsp
  - rkl/tbsp/ruokalusikka → tbsp
  - kpl/pcs/piece/pieces/kappale → portion

- [ ] **Step 4: Run and see PASS.** Command: `pnpm --filter @recipes/shared test units`
- [ ] **Step 5: Commit**: `git commit -am "feat(shared): units, amount parsing and formatting"`

### Task 3: Nutrition calculation

**Files:**
- Create: `packages/shared/src/nutrition.ts`
- Test: `packages/shared/test/nutrition.test.ts`

**Interfaces:**
- Produces:
  - `const NUTRIENTS = ['kcal','protein','carbs','sugar','fat','satFat','fibre','salt'] as const`
  - `type Nutrient = typeof NUTRIENTS[number]`
  - `type Per100g = Record<Nutrient, number | null>`
  - `interface NutritionLine { grams: number | null; per100g: Per100g }`
  - `interface NutritionResult { total: Record<Nutrient, number>; perServing: Record<Nutrient, number>; incomplete: Nutrient[]; missing: MissingLine[]; perLine: Array<Record<Nutrient, number | null>> }`
  - `type MissingLine = { index: number; reason: 'no_grams' } | { index: number; reason: 'missing_nutrients'; nutrients: Nutrient[] }`
  - `calculateNutrition(lines: NutritionLine[], servings: number): NutritionResult`. Totals sum only the known values; `incomplete` lists every nutrient with at least one unknown contribution.

- [ ] **Step 1: Write the failing tests**

```ts
const full = (kcal: number): Per100g => ({ kcal, protein: 10, carbs: 5, sugar: 1, fat: 2, satFat: 1, fibre: 0, salt: 0.1 });

it('sums and divides by servings', () => {
  const r = calculateNutrition([{ grams: 200, per100g: full(100) }, { grams: 50, per100g: full(200) }], 2);
  expect(r.total.kcal).toBe(300);
  expect(r.perServing.kcal).toBe(150);
  expect(r.incomplete).toEqual([]);
  expect(r.missing).toEqual([]);
});
it('never counts missing grams as zero: whole line is unknown', () => {
  const r = calculateNutrition([{ grams: 100, per100g: full(100) }, { grams: null, per100g: full(500) }], 1);
  expect(r.total.kcal).toBe(100);
  expect(r.incomplete).toEqual([...NUTRIENTS]);
  expect(r.missing).toEqual([{ index: 1, reason: 'no_grams' }]);
  expect(r.perLine[1].kcal).toBeNull();
});
it('marks only the missing nutrient incomplete', () => {
  const r = calculateNutrition([{ grams: 100, per100g: { ...full(100), fibre: null } }], 1);
  expect(r.incomplete).toEqual(['fibre']);
  expect(r.missing).toEqual([{ index: 0, reason: 'missing_nutrients', nutrients: ['fibre'] }]);
});
it('handles an empty recipe', () => {
  expect(calculateNutrition([], 1).total.kcal).toBe(0);
});
```

- [ ] **Step 2: Run it and see FAIL.** Run: `pnpm --filter @recipes/shared test nutrition`
- [ ] **Step 3: Implement `src/nutrition.ts`.** Throw `RangeError` if `servings < 1`.
- [ ] **Step 4: Run it and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(shared): nutrition calculation"`

### Task 4: Domain, API and filter schemas

**Files:**
- Create: `packages/shared/src/schemas/domain.ts`, `src/schemas/api.ts`, `src/schemas/filter.ts`
- Test: `packages/shared/test/schemas.test.ts`, `packages/shared/test/filter.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3
- Produces (in `domain.ts`):
  - `equipmentSchema` (enum from Global Constraints)
  - `categorySchema` (enum from Global Constraints)
  - `per100gSchema`: an object with every `Nutrient`, each `number ≥ 0 | null`
  - `portionSchema`: `{ key: string min 1, label: localizedTextSchema, grams: number > 0 }`
  - `recipeIngredientInputSchema`: `{ foodId: uuid, amount: number > 0, unit: Unit enum, portionKey?: string, note?: optionalLocalizedTextSchema }`, with a refine: `unit === 'portion'` ⇔ `portionKey` is present
  - `recipeStepInputSchema`: `{ text: localizedTextSchema, timerMinutes?: int ≥ 1 }`
  - `recipeInputSchema`:
    - `title`: localized
    - `intro?`, `notes?`: optional localized
    - `servings`: int 1..100
    - `totalMinutes`: int ≥ 0
    - `activeMinutes?`: int ≥ 0
    - `chillMinutes`: int ≥ 0, default 0
    - `equipment`: unique Equipment[]
    - `category`
    - `tags`: string[] (trimmed, lowercased, unique, max 20)
    - `ingredients`: min 1
    - `steps`: min 1
    - the inferred types are `RecipeInput`, `RecipeIngredientInput`
  - `customFoodInputSchema`:
    - `name`: localized
    - `brand?`
    - `per100g`: kcal, protein, carbs and fat required as numbers; sugar, satFat, fibre and salt nullable
    - `gramsPerDl?`: number > 0 | null
    - `portions`: Portion[], default []
    - `groupIds`: uuid[], default []
  - `foodConversionPatchSchema`: `{ gramsPerDl: number > 0 | null, portions: Portion[] }`
  - `groupInputSchema`: `{ name: localizedTextSchema }`
- Produces (in `api.ts`):
  - `foodSummarySchema`: `{ id, source: 'fineli'|'custom', name: LocalizedText, brand: string|null, per100g: Per100g, conversion: ConversionInfo, groupIds: string[], retired: boolean }`
  - `recipeNutritionSchema`: `{ perServing: Record<Nutrient,number>, incomplete: Nutrient[], missing: MissingLine[] }`
  - `recipeDetailSchema`:
    - `id`, `slug`
    - `title`, `intro?`, `notes?`
    - `servings`, `totalMinutes`, `activeMinutes: number|null`, `chillMinutes`
    - `equipment`, `category`, `tags`
    - `nutrition`, `missingLangs: Lang[]`
    - `ingredients`: `{ position, food: FoodSummary, amount, unit, portionKey: string|null, grams: number|null, note: LocalizedText|null }[]`
    - `steps`: `{ position, text, timerMinutes: number|null }[]`
    - `updatedAt: string`
  - `recipeSummarySchema`: `{ id, slug, title, totalMinutes, chillMinutes, equipment, category, perServing: { kcal, protein, carbs }, incomplete: Nutrient[], missingLangs: Lang[] }`
  - `fineliSyncRecordSchema`: `{ id, startedAt, finishedAt: string|null, status: 'running'|'succeeded'|'failed', fineliVersion: string|null, sourceFilename: string, counts: SyncCounts|null, error: string|null }`
  - `syncCountsSchema`: `{ added, updated, unchanged, retired, recipesRecalculated }`, all ints
  - `groupSummarySchema` → `GroupSummary`: `{ id, name: LocalizedText, fineliClass: string|null, foodCount: number }`
  - `foodSearchResultSchema` → `FoodSearchResult = FoodSummary & { matchKind: 'exact'|'prefix'|'word'|'fuzzy'; score: number }`
  - `importMatchResultSchema` → `MatchResult = { name: string; best: FoodSummary | null; confident: boolean; alternatives: FoodSummary[] }`
- Produces (in `filter.ts`):
  - `recipeFilterSchema`:
    - `q?`
    - `kcalMin?`, `kcalMax?`, `carbsMin?`, `carbsMax?`, `proteinMin?`, `proteinMax?`
    - `equipment?: Equipment[]`, `noCooking?: boolean`
    - `maxChillMinutes?`, `maxTotalMinutes?`
    - `includeFoods?`, `includeGroups?`, `excludeFoods?`, `excludeGroups?`: uuid[]
    - `category?`
    - all of it coerced from query strings
  - `toFilterQuery(f: RecipeFilter): URLSearchParams`. Arrays are comma-joined, and empty values are omitted.
  - `fromFilterQuery(p: URLSearchParams | Record<string,string>): RecipeFilter`. Invalid values are dropped rather than thrown.

- [ ] **Step 1: Write the failing tests**

```ts
it('requires portionKey exactly when unit is portion', () => {
  const base = { foodId: crypto.randomUUID(), amount: 1 };
  expect(recipeIngredientInputSchema.safeParse({ ...base, unit: 'portion' }).success).toBe(false);
  expect(recipeIngredientInputSchema.safeParse({ ...base, unit: 'g', portionKey: 'x' }).success).toBe(false);
  expect(recipeIngredientInputSchema.safeParse({ ...base, unit: 'portion', portionKey: 'medium' }).success).toBe(true);
});
it('rejects a recipe with no steps', () => { /* valid recipe fixture with steps: [] → success false */ });
it('requires the four core nutrients on custom foods', () => {
  expect(customFoodInputSchema.safeParse({ name: { en: 'Syrup' }, per100g: { kcal: 2, protein: 0, carbs: 0.5, fat: null, sugar: null, satFat: null, fibre: null, salt: null } }).success).toBe(false);
});
it('round-trips filters through the query string', () => {
  const f = { kcalMax: 300, noCooking: true, excludeGroups: [uuidA, uuidB], q: 'mustikka' };
  expect(fromFilterQuery(toFilterQuery(f))).toEqual(f);
});
it('drops invalid filter values', () => {
  expect(fromFilterQuery({ kcalMax: 'lots', equipment: 'oven,spaceship' })).toEqual({ equipment: ['oven'] });
});
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.** Command: `pnpm --filter @recipes/shared test`
- [ ] **Step 5: Commit**: `git commit -am "feat(shared): domain, api and filter schemas"`

### Task 5: Import JSON parsing and prompts

**Files:**
- Create: `packages/shared/src/importJson.ts`, `packages/shared/src/prompts.ts`
- Test: `packages/shared/test/importJson.test.ts`, `packages/shared/test/prompts.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2 and 4
- Produces (in `importJson.ts`):
  - `importedRecipeSchema`, the format the chat assistant returns. All texts are `{ en, fi }`.
    - `title`, `intro?`, `notes?`
    - `servings`: int ≥ 1, default 1
    - `totalMinutes?`, `activeMinutes?`, `chillMinutes?`
    - `equipment?: Equipment[]`, `category?`, `tags?`
    - `ingredients`: `{ name: string; amount: number|null; unit: string|null; note?: LocalizedText }[]`, min 1
    - `steps`: `{ text: LocalizedText; timerMinutes?: number }[]`, min 1
  - `extractJson(text: string): unknown`. Strips ``` fences, and otherwise takes the substring from the first `{` to the matching last `}`. Throws `ImportParseError('no_json')`.
  - `interface DraftIngredient { name: string; amount: number | null; unit: Unit | null; portionHint: string | null; note: LocalizedText | null; needsAttention: boolean; originalText: string }`
  - `parseImportedRecipe(text: string): { ok: true; draft: ImportDraft } | { ok: false; errors: string[] }`
    - `ImportDraft` is `ImportedRecipe` with its ingredients mapped to `DraftIngredient`, using `normalizeUnit`
    - an unknown unit or null amount gives `needsAttention: true`, with the line kept
    - error strings name the path, e.g. `"ingredients.2.amount: Expected number"`
- Produces (in `prompts.ts`):
  - `buildImportPrompt(): string`
  - `type RecipeTexts = { title: LocalizedText; intro?: LocalizedText; notes?: LocalizedText; steps: LocalizedText[]; ingredientNotes: (LocalizedText | null)[] }`
  - `extractRecipeTexts(r: Pick<RecipeInput,'title'|'intro'|'notes'|'steps'|'ingredients'>): RecipeTexts`
  - `buildTranslationPrompt(texts: RecipeTexts): string`
  - `parseTranslationResponse(text: string): { ok: true; texts: RecipeTexts } | { ok: false; errors: string[] }`
  - `applyRecipeTexts<T extends RecipeInput-like>(r: T, texts: RecipeTexts, opts: { overwrite: boolean }): T`. Fills only empty languages unless `overwrite`. Mismatched step/ingredient counts are an error, returned via `parseTranslationResponse`'s validation against the expected counts: `parseTranslationResponse(text, expected: { steps: number; ingredients: number })`.

- [ ] **Step 1: Write the failing tests**

```ts
it('extracts JSON wrapped in prose and code fences', () => {
  expect(extractJson('Here you go:\n```json\n{"a":1}\n```\nEnjoy!')).toEqual({ a: 1 });
});
it('flags unknown units instead of failing (Review Focus 5)', () => {
  const r = parseImportedRecipe(JSON.stringify({ title: { en: 'Toast', fi: 'Paahtoleipä' }, ingredients: [
    { name: 'salt', amount: 1, unit: 'ripaus' }, { name: 'butter', amount: 1, unit: 'rkl' }],
    steps: [{ text: { en: 'Toast.', fi: 'Paahda.' } }] }));
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.draft.ingredients[0]).toMatchObject({ unit: null, needsAttention: true, originalText: '1 ripaus salt' });
  expect(r.draft.ingredients[1]).toMatchObject({ unit: 'tbsp', needsAttention: false });
});
it('reports path-specific errors', () => {
  const r = parseImportedRecipe('{"title":{"en":"X"},"ingredients":[],"steps":[]}');
  expect(r.ok).toBe(false);
  if (r.ok) return;
  expect(r.errors.join('\n')).toMatch(/ingredients/);
});
it('import prompt asks for both languages and metric units only', () => {
  const p = buildImportPrompt();
  expect(p).toMatch(/"en"/); expect(p).toMatch(/"fi"/);
  for (const u of ['g', 'dl', 'tsp', 'tbsp']) expect(p).toContain(u);
  expect(p).toMatch(/do not include nutrition/i);
  expect(p).not.toMatch(/\bcups?\b(?! are not allowed)/i);
});
it('applyRecipeTexts fills only empty languages unless overwrite', () => {
  const r = { title: { en: 'Pancakes' }, steps: [{ text: { fi: 'Sekoita.' } }], ingredients: [], intro: undefined, notes: undefined } as any;
  const t = { title: { en: 'X', fi: 'Lätyt' }, steps: [{ en: 'Mix.', fi: 'Y' }], ingredientNotes: [] };
  const out = applyRecipeTexts(r, t, { overwrite: false });
  expect(out.title).toEqual({ en: 'Pancakes', fi: 'Lätyt' });
  expect(out.steps[0].text).toEqual({ en: 'Mix.', fi: 'Sekoita.' });
  expect(applyRecipeTexts(r, t, { overwrite: true }).title).toEqual({ en: 'X', fi: 'Lätyt' });
});
it('rejects a translation with the wrong number of steps', () => {
  const r = parseTranslationResponse('{"title":{"en":"a","fi":"b"},"steps":[],"ingredientNotes":[]}', { steps: 2, ingredients: 0 });
  expect(r.ok).toBe(false);
});
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement.**

  `buildImportPrompt` is fixed copy. It must:
  - describe the JSON shape with one complete example (bilingual, metric)
  - say that units are limited to g, kg, ml, dl, l, tsp, tbsp, pcs
  - say "cups, ounces and other non-metric units are not allowed. Convert them to metric"
  - ask for every text in both English and Finnish
  - ask that ingredient names be plain food names
  - ask for equipment, chill and total time where the text implies them
  - say "Do not include nutrition values"
  - say "reply with JSON only"

  `buildTranslationPrompt` embeds the `RecipeTexts` JSON and asks the assistant to fill every missing `en`/`fi`, keep the array lengths, and reply with JSON only.

- [ ] **Step 4: Run and see PASS.** Command: `pnpm --filter @recipes/shared test`
- [ ] **Step 5: Commit**: `git commit -am "feat(shared): import json parsing, import and translation prompts"`

---

## Phase 2: API and database

### Task 6: API scaffold, database schema and test harness

**Files:**
- Create: `apps/api/package.json`, `tsconfig.json`, `vitest.config.ts`, `drizzle.config.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/app.ts`, `src/server.ts`
- Create: `apps/api/test/globalSetup.ts`, `apps/api/test/helpers.ts`
- Test: `apps/api/test/health.test.ts`, `apps/api/test/schema.test.ts`

**Interfaces:**
- Consumes: `@recipes/shared`
- Produces:
  - `createDb(url: string): { db: Db; close(): Promise<void> }`, with `type Db = PostgresJsDatabase<typeof schema>`
  - `createApp(deps: { db: Db; auth: Auth; hooks?: { onFoodsChanged?(foodIds: string[]): Promise<void> } }): Hono`. Mounts every route under `/api`; `GET /api/health` returns `{ ok: true }`. Until Task 7, `auth` may be `null`; the type is finalized in Task 7.
  - Drizzle tables, with exact names used by later tasks:
    - `foods`: `id uuid pk default random`, `source text not null check in ('fineli','custom')`, `fineliId integer unique`, `nameEn text`, `nameFi text`, `brand text`, `kcal`/`protein`/`carbs`/`sugar`/`fat`/`satFat`/`fibre`/`salt` `double precision` nullable, `gramsPerDl double`, `gramsPerDlOverride double`, `portions jsonb not null default []`, `portionsOverride jsonb`, `groupsLocked boolean default false`, `retiredAt timestamptz`, `createdAt`, `updatedAt`
    - `ingredientGroups`: `id`, `nameEn`, `nameFi`, `fineliClass text unique`, `createdAt`
    - `foodGroups`: `foodId fk foods cascade`, `groupId fk ingredientGroups cascade`, pk (foodId, groupId)
    - `recipes`: `id`, `slug unique`, `title jsonb not null`, `intro jsonb`, `notes jsonb`, `servings int`, `totalMinutes int`, `activeMinutes int`, `chillMinutes int default 0`, `equipment text[] default {}`, `category text`, `tags text[] default {}`, per-serving `kcal`/`protein`/`carbs`/`sugar`/`fat`/`satFat`/`fibre`/`salt` double, `nutritionIncomplete text[] default {}`, `nutritionMissing jsonb default []`, `missingLangs text[] default {}`, `createdAt`, `updatedAt`
    - `recipeIngredients`: `id`, `recipeId fk cascade`, `position int`, `foodId fk foods restrict`, `amount double`, `unit text`, `portionKey text`, `grams double`, `note jsonb`
    - `recipeSteps`: `id`, `recipeId fk cascade`, `position int`, `text jsonb`, `timerMinutes int`
    - `fineliSyncs`: `id`, `startedAt`, `finishedAt`, `status text`, `fineliVersion text`, `sourceFilename text`, `counts jsonb`, `error text`
  - The first migration (custom SQL appended) creates:
    - extensions `pg_trgm` and `unaccent`
    - an `IMMUTABLE` function `f_unaccent(text)` wrapping `unaccent('unaccent', $1)`
    - GIN trigram indexes on `f_unaccent(lower(coalesce(name_fi,'')))` and `f_unaccent(lower(coalesce(name_en,'')))`
  - Test helpers:
    - `createTestContext(): Promise<{ app: Hono; db: Db; close(): Promise<void> }>`
    - `resetDb(db): Promise<void>`: truncates every non-auth table plus auth sessions
    - `makeFood(db, partial?): Promise<FoodRow>`: a custom food with complete nutrients by default
    - `globalSetup`: runs migrations on `TEST_DATABASE_URL`
    - Vitest runs with `fileParallelism: false`

- [ ] **Step 1: Write the failing tests**

```ts
it('GET /api/health', async () => {
  const res = await ctx.app.request('/api/health');
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
});
it('f_unaccent makes ä/ö searchable', async () => {
  const rows = await ctx.db.execute(sql`select f_unaccent(lower('Jäätelö')) as v`);
  expect(rows[0].v).toBe('jaatelo');
});
```

- [ ] **Step 2: Run and see FAIL.** Command: `pnpm --filter @recipes/api test`
- [ ] **Step 3: Implement**
  - the schema and `drizzle-kit generate`, appending the custom SQL to the migration
  - `migrate` script: `tsx src/db/migrate.ts`
  - `createApp`
  - `server.ts`: reads `.env` via `dotenv`, listens on `API_PORT`
  - scripts: `dev` (`tsx watch src/server.ts`), `test` (`vitest run`), `db:generate`, `db:migrate`
- [ ] **Step 4: Run `pnpm --filter @recipes/api db:migrate` then the tests. Expected: PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(api): hono app, drizzle schema, migrations, test harness"`

### Task 7: Auth and admin guard

**Files:**
- Create: `apps/api/src/auth.ts`, `src/middleware/requireAdmin.ts`, `scripts/seed-admin.ts`
- Modify: `apps/api/src/app.ts`, `src/db/schema.ts` (Better Auth tables via `npx @better-auth/cli generate`), `test/helpers.ts`
- Test: `apps/api/test/auth.test.ts`

**Interfaces:**
- Produces:
  - `createAuth(db: Db, opts: { allowSignUp: boolean; secret: string; baseURL: string }): Auth`. Email/password enabled, with `disableSignUp: !opts.allowSignUp`.
  - Mounted at `/api/auth/*` in `createApp`.
  - `requireAdmin`: Hono middleware. Returns 401 `{ error: 'unauthorized' }` without a valid session; otherwise sets `c.var.user`.
  - All admin routes in later tasks use the prefix `/api/admin/*` with `requireAdmin` applied once at that prefix.
  - Test helpers:
    - `seedAdmin(db): Promise<{ email; password }>`: uses a `createAuth(db, { allowSignUp: true, ... })` instance
    - `loginAsAdmin(app): Promise<string>`: returns a `cookie` header value
  - `pnpm --filter @recipes/api seed:admin` reads `ADMIN_EMAIL`/`ADMIN_PASSWORD`, does nothing if the user exists, and prints the result.

- [ ] **Step 1: Write the failing tests**

```ts
it('rejects sign-up in the running app', async () => {
  const res = await ctx.app.request('/api/auth/sign-up/email', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'x@example.com', password: 'longpassword1', name: 'x' }) });
  expect(res.status).toBeGreaterThanOrEqual(400);
});
it('admin routes need a session', async () => {
  expect((await ctx.app.request('/api/admin/ping')).status).toBe(401);
});
it('seeded admin can log in and reach admin routes', async () => {
  await seedAdmin(ctx.db);
  const cookie = await loginAsAdmin(ctx.app);
  expect((await ctx.app.request('/api/admin/ping', { headers: { cookie } })).status).toBe(200);
});
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement.** Add `GET /api/admin/ping` returning `{ ok: true }`; it is used only by the tests and the app's auth check. **Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(api): better auth, admin guard, seed script"`

### Task 8: Foods, conversions and groups

**Files:**
- Create: `apps/api/src/services/foods.ts`, `src/services/groups.ts`, `src/routes/foods.ts`, `src/routes/groups.ts`
- Test: `apps/api/test/foods.test.ts`, `apps/api/test/groups.test.ts`

**Interfaces:**
- Consumes: the schemas from Task 4, `requireAdmin`, and `recalculateRecipes` (from Task 10; until then, call it through an injectable hook `onFoodsChanged(foodIds)` defaulting to a no-op, which Task 10 wires up)
- Produces:
  - `toFoodSummary(row, groupIds): FoodSummary`. Effective conversion is `gramsPerDlOverride ?? gramsPerDl` and `portionsOverride ?? portions`.
  - `getFood(db, id): Promise<FoodSummary | null>`
  - Routes:
    - `GET /api/foods/:id`: public
    - `POST /api/admin/foods`: custom food, returns 201 `FoodSummary`
    - `PUT /api/admin/foods/:id`: custom foods only; 400 for a Fineli food. Triggers `onFoodsChanged`.
    - `DELETE /api/admin/foods/:id`: custom only. Returns 409 `{ error: 'food_in_use', recipes: [{ slug, title }] }` if any recipe uses it.
    - `PATCH /api/admin/foods/:id/conversion`: `foodConversionPatchSchema`. For Fineli foods it writes the `*Override` columns, for custom foods the base columns. Triggers `onFoodsChanged`.
    - `PUT /api/admin/foods/:id/groups`: `{ groupIds: uuid[] }`. Replaces membership; for Fineli foods it sets `groupsLocked = true`.
    - `GET /api/groups`: public, returns `GroupSummary[]` (including `foodCount`)
    - `POST /api/admin/groups`, `PUT /api/admin/groups/:id`, `DELETE /api/admin/groups/:id`

- [ ] **Step 1: Write the failing tests**

```ts
it('creates a custom product and reads it back', async () => { /* POST → 201, GET /api/foods/:id → name, per100g, source 'custom' */ });
it('refuses to delete a product a recipe uses (Review Focus 4)', async () => {
  const food = await makeFood(ctx.db);
  await insertRecipeUsing(ctx.db, food.id, { slug: 'smoothie', title: { en: 'Smoothie' } });
  const res = await ctx.app.request(`/api/admin/foods/${food.id}`, { method: 'DELETE', headers: { cookie } });
  expect(res.status).toBe(409);
  expect(await res.json()).toMatchObject({ error: 'food_in_use', recipes: [{ slug: 'smoothie' }] });
});
it('conversion patch on a Fineli food writes overrides and keeps imported values', async () => {
  const f = await makeFood(ctx.db, { source: 'fineli', fineliId: 1, gramsPerDl: 50 });
  await patch(`/api/admin/foods/${f.id}/conversion`, { gramsPerDl: 60, portions: [] });
  const row = await getFoodRow(ctx.db, f.id);
  expect(row.gramsPerDl).toBe(50); expect(row.gramsPerDlOverride).toBe(60);
  expect((await getJson(`/api/foods/${f.id}`)).conversion.gramsPerDl).toBe(60);
});
it('setting groups on a Fineli food locks them', async () => { /* PUT groups → groupsLocked true */ });
it('editing a custom food calls onFoodsChanged with its id', async () => { /* spy on hook */ });
it('admin food routes need a session', async () => { /* POST without cookie → 401 */ });
```

`insertRecipeUsing` is a test helper added to `test/helpers.ts` that inserts the rows directly. It is replaced by `saveRecipe` once Task 10 exists.

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.** Command: `pnpm --filter @recipes/api test foods groups`
- [ ] **Step 5: Commit**: `git commit -am "feat(api): custom foods, conversion overrides, ingredient groups"`

### Task 9: Food search

**Files:**
- Create: `apps/api/src/services/search.ts`
- Modify: `apps/api/src/routes/foods.ts`
- Test: `apps/api/test/search.test.ts`

**Interfaces:**
- Produces:
  - `searchFoods(db, q: string, opts?: { limit?: number }): Promise<FoodSearchResult[]>` (`FoodSearchResult` from Task 4)
    - default limit 10; excludes retired foods
    - compares on `f_unaccent(lower(name))` for both `nameFi` and `nameEn`
    - order: matchKind (exact, prefix, word, fuzzy), then custom before Fineli, then trigram similarity descending, then shorter name first
    - `word` means a later word of the name starts with `q`
    - `fuzzy` means `similarity > 0.3`
  - `GET /api/foods/search?q=`: public. Returns 400 if `q` is shorter than 2 characters after trimming; otherwise returns the results.

- [ ] **Step 1: Write the failing tests** (seed foods with `makeFood`)

```ts
// seed: 'Mustikka, tuore', 'Mustikkakeitto', 'Jäätelö, vanilja', 'Kananmuna, keitetty' (en 'Egg, boiled'),
//       custom 'Mustikkasiirappi 0%', retired 'Mustikka, vanha'
it('ranks prefix matches first and boosts custom products', async () => {
  const names = (await search('musti')).map(f => f.name.fi);
  expect(names.slice(0, 3)).toEqual(['Mustikkasiirappi 0%', 'Mustikka, tuore', 'Mustikkakeitto']);
  expect(names).not.toContain('Mustikka, vanha');
});
it('ignores ä/ö in queries', async () => { expect((await search('jaatelo'))[0].name.fi).toBe('Jäätelö, vanilja'); });
it('finds by English name and by later word', async () => {
  expect((await search('egg'))[0].name.fi).toBe('Kananmuna, keitetty');
  expect((await search('keitetty'))[0].matchKind).toBe('word');
});
it('tolerates a typo', async () => { expect((await search('mustika')).length).toBeGreaterThan(0); });
it('rejects one-character queries', async () => { expect((await ctx.app.request('/api/foods/search?q=m')).status).toBe(400); });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement** with one SQL query via Drizzle's `sql` template. **Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(api): food autocomplete search"`

### Task 10: Recipes: save, read and nutrition caching

**Files:**
- Create: `apps/api/src/services/recipes.ts`, `src/routes/recipes.ts`
- Modify: `apps/api/src/app.ts` (wire `onFoodsChanged` → `recalculateRecipes({ foodIds })`), `test/helpers.ts` (replace `insertRecipeUsing` with `saveRecipe`)
- Test: `apps/api/test/recipes.test.ts`

**Interfaces:**
- Consumes: `calculateNutrition`, `toGrams`, `missingLangs`, `recipeInputSchema`, `toFoodSummary`
- Produces:
  - `saveRecipe(db, input: RecipeInput, id?: string): Promise<RecipeDetail>`, in one transaction:
    - generates a unique slug from `title.en ?? title.fi` (lowercase ASCII via unaccent, with a `-2`, `-3` suffix on collision; the slug is kept on update)
    - replaces ingredients and steps
    - resolves `grams` per line with `toGrams` and the food's effective conversion
    - stores the cached per-serving nutrition, `nutritionIncomplete`, `nutritionMissing` (MissingLine with `index` = ingredient position) and `missingLangs` (the union over title, intro, notes, steps and ingredient notes that have text)
    - returns 400 `{ error: 'unknown_food', foodIds }` if a foodId doesn't exist
  - `recalculateRecipes(db, opts: { recipeIds?: string[]; foodIds?: string[] }): Promise<number>`: re-resolves grams and nutrition for the matching recipes and returns the count
  - `getRecipeBySlug(db, slug): Promise<RecipeDetail | null>`, `getRecipeById(db, id)`
  - Routes:
    - `GET /api/recipes/:slug`: public, 404 if missing
    - `POST /api/admin/recipes`: 201
    - `PUT /api/admin/recipes/:id`
    - `DELETE /api/admin/recipes/:id`: 204
    - `GET /api/admin/recipes/:id`: by id, for the editor

- [ ] **Step 1: Write the failing tests**

```ts
it('saves a recipe and caches per-serving nutrition', async () => {
  const cheese = await makeFood(ctx.db, { nameFi: 'Raejuusto', kcal: 100, protein: 12 /* others complete */ });
  const egg = await makeFood(ctx.db, { nameFi: 'Kananmuna', kcal: 140, portions: [{ key: 'medium', label: { en: 'medium' }, grams: 50 }] });
  const r = await post('/api/admin/recipes', recipe({ servings: 2, ingredients: [
    { foodId: cheese.id, amount: 200, unit: 'g' }, { foodId: egg.id, amount: 1, unit: 'portion', portionKey: 'medium' }] }));
  expect(r.status).toBe(201);
  const d = await r.json();
  expect(d.nutrition.perServing.kcal).toBe(135);   // (200 + 70) / 2
  expect(d.nutrition.incomplete).toEqual([]);
  expect(d.slug).toBe('cottage-cheese-pancakes');
});
it('keeps unconvertible lines and marks nutrition incomplete', async () => {
  // ingredient in 'dl' for a food without gramsPerDl → grams null, incomplete = all nutrients, missing [{index:0, reason:'no_grams'}]
});
it('generates unique slugs', async () => { /* two recipes same title → 'x' and 'x-2' */ });
it('records missing translations', async () => { /* title {en} only, steps {en} → missingLangs ['fi'] */ });
it('recalculates recipes when a used custom food changes', async () => {
  // save recipe with food kcal 100 → PUT /api/admin/foods/:id kcal 200 → GET recipe shows doubled kcal
});
it('public GET by slug, 404 for unknown', async () => { /* ... */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.** Command: `pnpm --filter @recipes/api test recipes foods`
- [ ] **Step 5: Commit**: `git commit -am "feat(api): recipe save/read with cached nutrition and recalculation"`

### Task 11: Recipe list and filters

**Files:**
- Create: `apps/api/src/services/recipeQuery.ts`
- Modify: `apps/api/src/routes/recipes.ts`
- Test: `apps/api/test/recipeQuery.test.ts`

**Interfaces:**
- Consumes: `recipeFilterSchema`, `fromFilterQuery`
- Produces:
  - `listRecipes(db, f: RecipeFilter): Promise<RecipeSummary[]>`, ordered by title in the reader's language, limit 500, no pagination. Semantics:
    - Nutrient min/max applies to the per-serving column, and the nutrient must not be in `nutritionIncomplete`.
    - `equipment`: overlap ("any of"). `noCooking`: empty equipment. If both are given, either may match.
    - `maxChillMinutes`, `maxTotalMinutes`: ≤.
    - `includeFoods`, `includeGroups`: all must be present; a group is present if any ingredient's food belongs to it.
    - `excludeFoods`, `excludeGroups`: none may be present.
    - `q`: unaccented, case-insensitive substring on `title->>'en'` or `title->>'fi'`.
    - `category`: equality.
  - `GET /api/recipes?<filter query>`: public. Returns `{ recipes: RecipeSummary[] }`, parsed with `fromFilterQuery`, plus a `lang` param (default `en`) used only for ordering.

- [ ] **Step 1: Write the failing tests.** Seed three recipes via `saveRecipe`:
  - "Overnight oats": no equipment, chill 480, 250 kcal, includes a milk food in group "dairy"
  - "Omelette": stovetop, 300 kcal, includes egg in group "egg"
  - "Mystery bake": oven, with one unconvertible line, so kcal is incomplete

```ts
it('filters by max kcal and skips incomplete recipes', async () => {
  expect(titles(await list({ kcalMax: 400 }))).toEqual(['Omelette', 'Overnight oats']);
});
it('no cooking means empty equipment', async () => { expect(titles(await list({ noCooking: true }))).toEqual(['Overnight oats']); });
it('equipment is any-of, and combines with noCooking as OR', async () => {
  expect(titles(await list({ equipment: ['oven', 'stovetop'] }))).toEqual(['Mystery bake', 'Omelette']);
  expect(titles(await list({ equipment: ['stovetop'], noCooking: true }))).toEqual(['Omelette', 'Overnight oats']);
});
it('excludes by group (no egg)', async () => { expect(titles(await list({ excludeGroups: [eggGroup] }))).not.toContain('Omelette'); });
it('includes require all listed foods', async () => { /* includeFoods [milk, egg] → [] ; [milk] → ['Overnight oats'] */ });
it('max chill time', async () => { expect(titles(await list({ maxChillMinutes: 60 }))).not.toContain('Overnight oats'); });
it('title search ignores ä/ö', async () => { /* recipe 'Mustikkapiirakka' (fi) found by q 'mustikkapiirakka' and 'piirakka' */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(api): recipe list filters"`

### Task 12: Fineli package parser

> **Package is available:** `data/Fineli_Rel20.zip` (Release 20.0, gitignored). Its format was checked on 2026-12-07; the facts below are confirmed.

**Confirmed package format:**
- **Files and encoding:** `;`-separated, decimal comma, ISO-8859-1, CRLF line endings. Missing values are empty fields.
- **`food.csv`:** `FOODID;FOODNAME;FOODTYPE;PROCESS;EDPORT;IGCLASS;IGCLASSP;FUCLASS;FUCLASSP`.
  - `FOODTYPE` is `FOOD` (1,527 basic foods) or `DISH` (2,711 composite dishes and recipes). **Import only `FOODTYPE = FOOD`**: the owner wants basic ingredients only. Never import `DISH` (nor `SUPPLE` if it appears).
- **Names:** `foodname_FI.csv` and `foodname_EN.csv` (`FOODID;FOODNAME;LANG`) are in UPPER CASE. Convert to sentence case: "MUSTIKKA, METSÄMUSTIKKA" → "Mustikka, metsämustikka". Keep "VL" (vähälaktoosinen) and other all-caps abbreviations of 2–3 letters as they are.
- **Nutrients:** `component_value.csv` is `FOODID;EUFDNAME;BESTLOC;...`, with values per 100 g of edible part. Codes and units come from `component.csv`:
  - `ENERC` is in kJ (kcal = kJ ÷ 4.184)
  - `PROT`, `CHOAVL` (carbs), `SUGAR`, `FAT`, `FASAT` and `FIBC` are in g
  - `NACL` is in mg (salt g = mg ÷ 1000)
- **Units:** `foodaddunit.csv` is `FOODID;FOODUNIT;MASS`, with grams per unit. Unit labels come from `foodunit_{EN,FI}.csv`.
  - `DL` → `gramsPerDl`. If `DL` is missing, derive it from `RKL` (×100/15) or `TL` (×100/5).
  - `KPL_S`, `KPL_M`, `KPL_L` and `KPL_VALM` → portions (keys `small`, `medium`, `large`, `manufacturer`), labelled from `foodunit_*`.
  - Skip `PORTS`, `PORTM`, `PORTL`, `PORTTBL` and `PORT1000KJ`: these are serving sizes, not kitchen measures.
- **Groups:** use `IGCLASS` (ingredient class, e.g. `EGG`, `BERRY`, `CHEEUNLO`) with names from `igclass_{EN,FI}.csv`. Its classes match how people think about "no egg" and "no cottage cheese".
- **Version:** read it from `descript.txt` (the line containing "Release", e.g. `20.0`).
- **Licence:** CC BY 4.0, © THL. The attribution in Global Constraints is fine.

**Files:**
- Create: `apps/api/src/fineli/FORMAT.md` (copy of the confirmed facts above, plus worked examples), `src/fineli/parse.ts`, `test/fixtures/fineli/` (a trimmed copy of the real package: the same files and headers, ISO-8859-1, about 8 foods: `KANANMUNA, KUORETON` (858), `MUSTIKKA, METSÄMUSTIKKA` (442), `RAEJUUSTO, RASVAA 2-5 %, VL` (11155), `MANTELI` (379), `SOKERI` (1), one food with an empty nutrient value, and two `DISH` rows that must be skipped)
- Test: `apps/api/test/fineliParse.test.ts`

**Interfaces:**
- Produces:
  - `interface FineliFood { fineliId: number; nameFi: string; nameEn: string | null; classCode: string | null; per100g: Per100g; gramsPerDl: number | null; portions: Portion[] }`
  - `interface FineliClass { code: string; nameFi: string; nameEn: string | null }`
  - `interface FineliDataset { version: string | null; foods: FineliFood[]; classes: FineliClass[] }`
  - `parseFineliZip(zip: Uint8Array): FineliDataset`: throws `FineliFormatError` naming any missing file or column

- [ ] **Step 1: Write `FORMAT.md`** from the confirmed facts above. Add worked examples read by hand from the real CSVs, such as egg 858's kcal and salt. The checklist below was the original inspection list and is now answered; use it only to double-check:
  - the file names
  - the delimiter (`;` is expected), decimal separator (`,` is expected) and encoding (ISO-8859-1 or UTF-8; check the bytes)
  - which file holds the names (fi/en), the food classes, the nutrient values and the units/portions
  - the release or version string, if one exists
  - the nutrient codes, which are expected to be:
    - `ENERC` (kJ; kcal = kJ ÷ 4.184)
    - `PROT`, `CHOAVL` (carbs), `SUGAR`, `FAT`, `FASAT`, `FIBC`
    - `NACL` (expected in mg; salt g = mg ÷ 1000)
  - whether a decilitre unit exists, which gives `gramsPerDl`
  - which class field to use for groups (the food-use class is expected)
  - the exact attribution wording the package asks for. Update the Global Constraints attribution strings if it differs.
  - **If there are no English names, no per-100 g values, or no unit/portion data,** stop and report to the owner before continuing (spec, "First build task").
- [ ] **Step 2: Build the trimmed fixture zip** with a small script in `test/fixtures/fineli/make-fixture.ts`. It keeps the original encoding and delimiter.
- [ ] **Step 3: Write the failing tests**

```ts
const ds = parseFineliZip(readFileSync(fixturePath));
it('imports only basic foods (FOODTYPE = FOOD), never dishes', () => {
  expect(ds.foods.every(f => f.fineliId !== dishIdA && f.fineliId !== dishIdB)).toBe(true);
});
it('converts upper-case names to sentence case', () => {
  expect(ds.foods.find(f => f.fineliId === 442)!.nameFi).toBe('Mustikka, metsämustikka');
  expect(ds.foods.find(f => f.fineliId === 11155)!.nameFi).toBe('Raejuusto, rasvaa 2-5 %, VL');
});
it('reads foods with both names', () => {
  const berry = ds.foods.find(f => f.nameFi.startsWith('Mustikka'))!;
  expect(berry.nameEn).toMatch(/blueberry/i);
});
it('keeps ä/ö intact and parses decimal commas (Review Focus 1)', () => {
  expect(ds.foods.some(f => /[äö]/.test(f.nameFi))).toBe(true);
  expect(ds.foods.every(f => !/�|Ã/.test(f.nameFi))).toBe(true);
  // pick a value from the fixture that has a decimal comma and assert its exact parsed number
});
it('converts energy to kcal and sodium chloride to grams', () => { /* assert one food's kcal and salt against FORMAT.md worked example */ });
it('missing values are null, not 0', () => { /* a nutrient absent in the CSV for some food → null */ });
it('maps portions and gramsPerDl', () => { /* egg has a medium portion with grams; a liquid/flour has gramsPerDl */ });
it('reports a missing file clearly', () => { expect(() => parseFineliZip(zipWithout('food.csv'))).toThrow(/food/); });
```

  Fill the fixture-specific expected numbers from FORMAT.md, using values read by hand from the real CSV.

- [ ] **Step 4: Run and see FAIL. Step 5: Implement. Step 6: Run and see PASS.**
- [ ] **Step 7: Commit**: `git commit -am "feat(api): fineli open data parser"`

### Task 13: Fineli import, sync endpoint, history and CLI

**Files:**
- Create: `apps/api/src/fineli/importer.ts`, `src/routes/fineli.ts`, `scripts/import-fineli.ts`
- Test: `apps/api/test/fineliImport.test.ts`

**Interfaces:**
- Consumes: `FineliDataset`, `parseFineliZip`, `recalculateRecipes`
- Produces:
  - `importFineliDataset(db, ds: FineliDataset): Promise<SyncCounts>`, in one transaction:
    - upserts foods by `fineliId` (base columns only, never `*Override`)
    - upserts groups by `fineliClass`
    - replaces membership only for foods with `groupsLocked = false`
    - sets `retiredAt` on Fineli foods missing from `ds`, and clears it on foods that reappear
    - never touches `source = 'custom'` rows
    - recalculates recipes that use updated or retired foods
  - `runFineliSync(db, zip: Uint8Array, filename: string): Promise<FineliSyncRecord>`:
    - inserts a `running` row, parses, imports, and marks the row `succeeded` with counts
    - on any error, the import transaction rolls back and the row becomes `failed` with `error`
  - Routes:
    - `POST /api/admin/fineli/sync`: multipart, field `file`, max 50 MB. Returns the record. 409 if a sync is already `running`.
    - `GET /api/admin/fineli/syncs`: `{ lastSuccess: FineliSyncRecord | null, history: FineliSyncRecord[] }`, last 10, newest first
  - `pnpm --filter @recipes/api import:fineli <zip>`: calls `runFineliSync` and prints the counts

- [ ] **Step 1: Write the failing tests** (build datasets in code; no zip needed except for one route test using the Task 12 fixture)

```ts
it('adds then updates without touching overrides', async () => {
  await importFineliDataset(ctx.db, ds([food(1, { kcal: 50 })]));
  const f = await byFineliId(1);
  await patchConversion(f.id, { gramsPerDl: 70, portions: [] });
  const counts = await importFineliDataset(ctx.db, ds([food(1, { kcal: 55, gramsPerDl: 40 })]));
  expect(counts).toMatchObject({ added: 0, updated: 1 });
  const s = await getJson(`/api/foods/${f.id}`);
  expect(s.per100g.kcal).toBe(55); expect(s.conversion.gramsPerDl).toBe(70);
});
it('retires removed foods; recipes keep working; search hides them', async () => { /* ... retired 1, recipe still GETs, search excludes */ });
it('never touches custom products', async () => { /* custom food unchanged after import */ });
it('respects locked group membership', async () => { /* admin set groups → re-import with different class → membership unchanged */ });
it('recalculates affected recipes and counts them', async () => { /* recipe kcal changes; counts.recipesRecalculated === 1 */ });
it('a failed sync changes nothing and is recorded, but lastSuccess stays', async () => {
  await runFineliSync(ctx.db, fixtureZip, 'ok.zip');
  const bad = await runFineliSync(ctx.db, new Uint8Array([1, 2, 3]), 'bad.zip');
  expect(bad.status).toBe('failed');
  const { lastSuccess, history } = await getJson('/api/admin/fineli/syncs');
  expect(lastSuccess.sourceFilename).toBe('ok.zip');
  expect(history[0].status).toBe('failed');
});
it('POST sync requires admin and accepts multipart upload', async () => { /* 401 without cookie; 200 with fixture */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Seed the real data locally.** Run: `pnpm --filter @recipes/api import:fineli data/Fineli_Rel20.zip`. Expected: `added` = 1527 (FOOD rows only) and the run finishes in under a minute.
- [ ] **Step 6: Commit**: `git commit -am "feat(api): fineli import, manual sync endpoint and history"`

### Task 14: Ingredient matching for imported drafts

**Files:**
- Create: `apps/api/src/routes/importMatch.ts`
- Test: `apps/api/test/importMatch.test.ts`

**Interfaces:**
- Consumes: `searchFoods`
- Produces: `POST /api/admin/import/match` with body `{ names: string[] }` (1..100). Returns `{ matches: MatchResult[] }` (from Task 4) in input order.
  - `best` is the first search result and `alternatives` the next four.
  - `confident` is true only when `best.matchKind` is `exact` or `prefix`.
  - Names under 2 characters get `best: null`.

- [ ] **Step 1: Write the failing test**

```ts
it('matches names in order with confidence', async () => {
  // seed 'Raejuusto', 'Kananmuna, keitetty'
  const { matches } = await post('/api/admin/import/match', { names: ['raejuusto', 'muna', 'unicorn dust'] });
  expect(matches[0]).toMatchObject({ name: 'raejuusto', confident: true });
  expect(matches[1].confident).toBe(false);        // 'muna' is a later-word/fuzzy match
  expect(matches[2]).toMatchObject({ best: null, confident: false });
});
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(api): ingredient matching for imports"`

---

## Phase 3: App

App tests run with `pnpm --filter @recipes/app test` (jest-expo preset, @testing-library/react-native). API calls are mocked at `src/lib/api.ts`.

### Task 15: App scaffold: providers, theme, i18n, API client, dev proxy

**Files:**
- Create:
  - `apps/app` via `pnpm create expo-app apps/app --template tabs`, then trimmed to Expo Router with no tabs
  - `metro.config.js`, `tailwind.config.js`, `global.css`, `app/_layout.tsx`, `app/+html.tsx`
  - `src/lib/api.ts`, `src/lib/query.ts`, `src/lib/i18n.ts`, `src/locales/en.json`, `src/locales/fi.json`
  - `src/components/PageFrame.tsx`, `src/components/LanguageSwitch.tsx`, `src/components/LangBadge.tsx`, `src/components/Footer.tsx`
- Test: `apps/app/src/lib/__tests__/api.test.ts`, `apps/app/src/lib/__tests__/i18n.test.ts`, `apps/app/src/components/__tests__/LangBadge.test.tsx`

**Interfaces:**
- Produces:
  - `apiGet<T>(path: string, schema: ZodType<T>, init?): Promise<T>`, `apiSend<T>(method, path, body, schema): Promise<T>`. Both use same-origin relative `/api/...` with `credentials: 'include'`. A non-2xx response throws `ApiError { status: number; body: unknown }`, and the response is validated with the shared schema.
  - `queryClient`, `QueryProvider`. Persisted with `createAsyncStoragePersister` over idb-keyval: `maxAge` 30 days, buster = app version, only `['recipe', slug]` and `['recipes', ...]` queries persisted.
  - `useLang(): { lang: Lang; setLang(l: Lang): void }`. Default `en`, persisted in localStorage, and drives i18next.
  - `<PageFrame>`: parchment background, ink text, thin double rule border. Static, no animation.
  - `<LangBadge lang>`: a small "FI"/"EN" marker, used wherever `pickText` returns `isFallback`.
  - `<Footer>`: the attribution text from Global Constraints, in the current language.
  - Fonts: Libre Baskerville 400 + 700 only, loaded in `_layout.tsx`.
  - Tailwind colours: `parchment`, `ink`, `rule`.
  - `metro.config.js`: `server.enhanceMiddleware` proxies `/api` to `http://localhost:${API_PORT}`, using `http-proxy-middleware`.

- [ ] **Step 1: Write the failing tests**

```ts
it('apiGet validates and throws ApiError on 4xx', async () => {
  global.fetch = jest.fn().mockResolvedValue(new Response('{"error":"x"}', { status: 404 }));
  await expect(apiGet('/api/recipes/nope', recipeDetailSchema)).rejects.toMatchObject({ status: 404 });
});
it('en and fi locale files have the same keys', () => {
  expect(flatKeys(fi).sort()).toEqual(flatKeys(en).sort());
});
it('LangBadge shows the fallback language', () => {
  render(<LangBadge lang="fi" />); expect(screen.getByText('FI')).toBeTruthy();
});
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement.** Root `pnpm dev` now runs the API and `expo start --web` together.
- [ ] **Step 4: Run and see PASS, then check it manually.** Run `pnpm dev` and open `http://localhost:8081`. Expected:
  - the parchment frame and footer render
  - the language switch changes the footer text
  - `fetch('/api/health')` in the browser console returns `{ ok: true }` (proves the proxy works)
- [ ] **Step 5: Commit**: `git commit -am "feat(app): expo scaffold, theme, i18n, api client, dev proxy"`

### Task 16: Food autocomplete component

**Files:**
- Create: `apps/app/src/components/FoodAutocomplete.tsx`, `src/hooks/useFoodSearch.ts`
- Test: `apps/app/src/components/__tests__/FoodAutocomplete.test.tsx`

**Interfaces:**
- Produces:
  - `useFoodSearch(q: string): { results: FoodSearchResult[]; loading: boolean }`. Debounced 250 ms, enabled at 2 or more trimmed characters.
  - `<FoodAutocomplete onSelect={(f: FoodSummary) => void} onCreateNew?={(typed: string) => void} groups?={GroupSummary[]} onSelectGroup?={(g) => void} placeholder? />`:
    - rows show the name in the current language (with `LangBadge` on fallback) and a source badge ("Fineli" / "My product" via i18n)
    - groups matching the query (client-side filter) are listed first when `groups` is given
    - arrow keys move and Enter selects (web)
    - when there are no results and `onCreateNew` is set, it shows an "Add as new product" row

- [ ] **Step 1: Write the failing tests**

```ts
it('does not search before 2 characters and debounces', async () => { /* type 'm' → no api call; 'mus' quickly → one call after 250ms (jest fake timers) */ });
it('shows source badges', async () => { /* results with source fineli/custom → 'Fineli' and 'My product' */ });
it('offers Add as new product when nothing matches', async () => {
  /* api returns [] for 'syrup x' → press row → onCreateNew('syrup x') */
});
it('shows fallback marker when the English name is missing', async () => { /* lang en, name {fi:'Raejuusto'} → 'FI' badge */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(app): food autocomplete"`

### Task 17: Recipe list and filter panel

**Files:**
- Create: `apps/app/app/index.tsx`, `src/components/FilterPanel.tsx`, `src/components/RecipeCard.tsx`, `src/hooks/useRecipeFilters.ts`
- Test: `apps/app/src/components/__tests__/FilterPanel.test.tsx`, `apps/app/src/components/__tests__/RecipeCard.test.tsx`

**Interfaces:**
- Consumes: `toFilterQuery`, `fromFilterQuery`, `FoodAutocomplete`, `GET /api/recipes`, `GET /api/groups`
- Produces:
  - `useRecipeFilters(): [RecipeFilter, (f: RecipeFilter) => void]`. Stored in the URL search params via Expo Router, so a filtered view can be bookmarked.
  - `<FilterPanel value onChange />`, laid out as in the spec sketch:
    - min/max inputs for kcal, carbs and protein (decimal comma accepted, via `parseAmount`)
    - equipment checkboxes plus "No cooking"
    - max chill and max total time selects
    - include/exclude chip lists using `FoodAutocomplete` with groups
    - a "Clear" button
    - layout: a sidebar on width ≥ 768 and a bottom sheet behind a "Filters (n)" button below that
  - `<RecipeCard recipe: RecipeSummary />`:
    - title (with `LangBadge` on fallback)
    - kcal and protein per serving, with a "≥" prefix and an "incomplete" marker when that nutrient is in `incomplete`
    - total time, chill time if > 0, and equipment icons (or "No cooking")
    - links to `/recipes/[slug]`

- [ ] **Step 1: Write the failing tests**

```ts
it('shows ≥ and incomplete marker for incomplete kcal', () => {
  render(<RecipeCard recipe={{ ...summary, perServing: { kcal: 210, protein: 12, carbs: 8 }, incomplete: ['kcal'] }} />);
  expect(screen.getByText(/≥\s*210/)).toBeTruthy(); expect(screen.getByText(/incomplete/i)).toBeTruthy();
});
it('accepts decimal comma in nutrient inputs', () => { /* type '12,5' in carbs max → onChange({carbsMax:12.5}) */ });
it('adding an excluded group creates a chip and updates the filter', () => { /* ... excludeGroups [id] */ });
it('No cooking toggles noCooking', () => { /* ... */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(app): recipe list with filters"`

### Task 18: Recipe page: ingredients, steps and nutrition

**Files:**
- Create:
  - `apps/app/app/recipes/[slug].tsx`
  - `src/components/recipe/IngredientsTab.tsx`, `StepsTab.tsx`, `NutritionTab.tsx`
  - `src/hooks/useScaledIngredients.ts`, `src/lib/useWakeLock.ts`
- Test: `apps/app/src/hooks/__tests__/useScaledIngredients.test.ts`, `apps/app/src/components/__tests__/RecipeTabs.test.tsx`

**Interfaces:**
- Consumes: `recipeDetailSchema`, `convertQuantity`, `availableUnits`, `formatAmount`, `unitLabel`, `calculateNutrition`, `pickText`
- Produces:
  - `useScaledIngredients(recipe: RecipeDetail, servings: number): Array<{ position; name; display: Quantity; options: Array<{unit; portionKey?}>; cycleUnit(): void; note }>`. Scales the amount by `servings / recipe.servings`. Each line's chosen unit lives in local state, and `cycleUnit` moves to the next of `availableUnits`.
  - `useWakeLock(active: boolean): void`. Uses `navigator.wakeLock.request('screen')` when available, re-acquires on `visibilitychange`, and is a no-op when unsupported.
  - Page layout:
    - `PageFrame` with the title (serif), intro, and a meta row (servings, times, equipment)
    - three tabs: Ingredients / Steps / Nutrition
    - static: no transitions between tabs
    - the wake lock is active while the page is open
  - Steps tab:
    - a numbered list in large type
    - tapping a step toggles "done" (dimmed)
    - a step with `timerMinutes` shows a "Start n min timer" button with a countdown and a vibrate/beep when finished (where supported)
  - Nutrition tab:
    - a per-serving / whole-recipe toggle
    - a table of all 8 nutrients with "≥" and the incomplete marker
    - a per-ingredient breakdown from `calculateNutrition(...).perLine`
    - a list of missing lines in plain words ("2 dl almond flour: weight unknown")

- [ ] **Step 1: Write the failing tests**

```ts
it('scales amounts by servings', () => { /* recipe servings 2, cheese 200 g → servings 3 shows 300 g */ });
it('cycles through reachable units only', () => {
  /* tbsp line, food without gramsPerDl → cycle tbsp→… never shows g; with gramsPerDl shows g */
});
it('formats amounts in Finnish', () => { /* lang fi, 1.5 dl → '1,5 dl' */ });
it('Nutrition tab marks incomplete nutrients and lists missing lines', () => { /* ... */ });
it('shows a language badge for fallback step text', () => { /* lang en, step {fi:'Sekoita.'} → 'FI' */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(app): recipe page with ingredients, steps, nutrition"`

### Task 19: Login and admin shell

**Files:**
- Create: `apps/app/app/login.tsx`, `app/admin/_layout.tsx`, `app/admin/index.tsx`, `src/lib/auth.ts`
- Test: `apps/app/src/lib/__tests__/auth.test.tsx`

**Interfaces:**
- Produces:
  - `authClient = createAuthClient({ baseURL: window.location.origin + '/api/auth' })`
  - `useSession(): { isAdmin: boolean; loading: boolean }`
  - `signIn(email, password)`, `signOut()`
  - `admin/_layout.tsx`: redirects to `/login?next=...` when not signed in
  - Header shows an "Admin" link and a "Sign out" button only when signed in. `LanguageSwitch` is always shown.
  - `admin/index.tsx` (dashboard):
    - nav links: New recipe, Import recipe, Products, Groups
    - the recipes list with edit links and missing-language badges (from `GET /api/recipes`, which includes `missingLangs`)
    - a slot for the Fineli card, filled in Task 23

- [ ] **Step 1: Write the failing tests**

```ts
it('redirects to login when no session', () => { /* mock useSession → not admin → Redirect to /login?next=/admin */ });
it('shows a wrong-password error without clearing the email', () => { /* ... */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(app): login and admin shell"`

### Task 20: Recipe editor with inline new product

**Files:**
- Create:
  - `apps/app/app/admin/recipes/new.tsx`, `app/admin/recipes/[id].tsx`
  - `src/components/editor/RecipeEditor.tsx`, `LocalizedTextField.tsx`, `IngredientRowEditor.tsx`, `NutritionPreview.tsx`
  - `src/components/products/ProductForm.tsx`, `src/components/products/NewProductDialog.tsx`
  - `src/hooks/useRecipeDraft.ts`
- Test: `apps/app/src/components/__tests__/RecipeEditor.test.tsx`, `apps/app/src/hooks/__tests__/useRecipeDraft.test.ts`

**Interfaces:**
- Consumes: `FoodAutocomplete`, `recipeInputSchema`, `calculateNutrition`, `toGrams`, `availableUnits`, `parseAmount`, `customFoodInputSchema`
- Produces:
  - `type DraftLine = { food: FoodSummary | null; amountText: string; unit: Unit | null; portionKey?: string; note?: LocalizedText; needsAttention: boolean; originalText?: string; candidates?: FoodSummary[] }`
  - `useRecipeDraft(initial?: RecipeDetail | ImportDraftWithMatches)` returns:
    - `draft`
    - setters for each field
    - `addLine`, `removeLine`, `moveLine`, `addStep`, `removeStep`, `moveStep`
    - `toInput(): { ok: true; input: RecipeInput } | { ok: false; errors: string[] }`
    - `nutrition: NutritionResult`, computed live with the shared calculator from each line's food data
  - `<LocalizedTextField label value onChange multiline? />`: EN and FI fields side by side (stacked below 768 px), with a dot on an empty language.
  - `<IngredientRowEditor>`:
    - autocomplete (with `onCreateNew` → `NewProductDialog`), amount text, a unit select limited to the units the chosen food can convert, and a note
    - shows "weight unknown" when `toGrams` is null
    - a `needsAttention` line shows its `originalText` and candidate chips
  - `<NewProductDialog initialName onCreated={(f: FoodSummary) => void} />`:
    - wraps `ProductForm`, posting to `/api/admin/foods`
    - the created product replaces the line's food immediately
  - `<NutritionPreview result servings />`: a compact per-serving panel with incomplete markers.
  - Saving:
    - Save is disabled while `toInput()` fails, and the errors are listed.
    - Saving POSTs or PUTs the recipe, then navigates to `/recipes/[slug]`.
    - Delete asks for confirmation, then DELETEs.

- [ ] **Step 1: Write the failing tests**

```ts
it('toInput rejects lines without a food and lists the error', () => { /* ... */ });
it('amount accepts decimal comma', () => { /* amountText '1,5' → input amount 1.5 */ });
it('live nutrition updates when a line changes', () => { /* ... */ });
it('unit select only offers convertible units', () => { /* food without gramsPerDl, current unit dl → options exclude g */ });
it('creating a new product from the autocomplete fills the line', async () => {
  /* no results → 'Add as new product' → fill kcal/protein/carbs/fat → save → line.food is the new product */
});
it('missing nutrients block product creation, missing optional ones do not', () => { /* kcal empty → error; fibre empty → ok */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(app): recipe editor with inline product creation"`

### Task 21: Import from text and translation prompt

**Files:**
- Create: `apps/app/app/admin/import.tsx`, `src/components/editor/TranslationPromptPanel.tsx`
- Modify: `apps/app/src/components/editor/RecipeEditor.tsx` (adds the translation panel), `src/hooks/useRecipeDraft.ts` (initialising from an import)
- Test: `apps/app/src/components/__tests__/ImportPage.test.tsx`, `apps/app/src/components/__tests__/TranslationPromptPanel.test.tsx`

**Interfaces:**
- Consumes: `buildImportPrompt`, `parseImportedRecipe`, `buildTranslationPrompt`, `parseTranslationResponse`, `applyRecipeTexts`, `extractRecipeTexts`, `POST /api/admin/import/match`
- Produces:
  - **Import page**, in three steps on one screen:
    1. "Copy prompt": copies `buildImportPrompt()` to the clipboard via `expo-clipboard`, with a short how-to text.
    2. Paste the answer and press "Create draft": runs `parseImportedRecipe`. On errors, lists them and keeps the pasted text.
    3. Ingredient names are matched with `/api/admin/import/match`. Confident matches are pre-selected. The rest become `needsAttention` lines with their candidates, and a line with no best match offers "Add as new product".
    The page then opens `RecipeEditor` with the draft (unsaved).
  - `type ImportDraftWithMatches = ImportDraft & { matches: MatchResult[] }`: the editor's initial input.
  - **Translation panel** in the editor:
    - "Copy translation prompt", built from `extractRecipeTexts(current draft)`
    - a paste box, an "Overwrite existing text" checkbox (off by default) and "Apply"
    - applying runs `parseTranslationResponse` with the current step/ingredient counts, then `applyRecipeTexts`
    - only the draft changes, nothing is saved

- [ ] **Step 1: Write the failing tests**

```ts
it('creates a draft with matched and flagged ingredients (Review Focus 5)', async () => {
  /* paste JSON with 'raejuusto' 200 g and 'suolaa' 1 'ripaus'; match API → confident for raejuusto, none for suolaa
     → editor shows raejuusto selected; suolaa line shows '1 ripaus suolaa' and 'needs attention' */
});
it('shows validation errors and keeps the pasted text', () => { /* paste '{}' → errors listed, textarea still has '{}' */ });
it('translation fills only empty languages by default', () => { /* draft title {en:'Pancakes'}; paste {title:{en:'X',fi:'Lätyt'},...} → title {en:'Pancakes', fi:'Lätyt'} */ });
it('translation with wrong step count is rejected with a message', () => { /* ... */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(app): import recipe from text and translation prompt"`

### Task 22: Products and groups admin

**Files:**
- Create: `apps/app/app/admin/products/index.tsx`, `app/admin/products/[id].tsx`, `app/admin/groups.tsx`, `src/components/products/ConversionEditor.tsx`, `src/components/products/GroupPicker.tsx`
- Test: `apps/app/src/components/__tests__/ProductsAdmin.test.tsx`

**Interfaces:**
- Consumes: `ProductForm`, `FoodAutocomplete`, the food and group routes from Task 8
- Produces:
  - **Products list:**
    - custom products (via `GET /api/foods/search` is not enough, so add `GET /api/admin/foods?source=custom` in this task, in `apps/api/src/routes/foods.ts`, with a test in `apps/api/test/foods.test.ts`)
    - a "Find any food" autocomplete that opens `/admin/products/[id]`
    - a "New product" button
  - **Product detail:**
    - custom: the full `ProductForm` and Delete. A 409 shows "Used in: <recipe links>".
    - Fineli: read-only nutrients, plus `ConversionEditor` (grams per dl and the portions list) and `GroupPicker`
  - **Groups page:** a list with food counts, create, rename (both languages) and delete (with a confirmation that says it removes the group from N foods).

- [ ] **Step 1: Write the failing tests**

```ts
it('deleting a used product shows where it is used', async () => { /* api DELETE → 409 body → 'Used in' + recipe title link */ });
it('Fineli product shows conversion editor but not nutrient inputs', () => { /* ... */ });
it('saves portions with decimal comma grams', () => { /* '52,5' → 52.5 in PATCH body */ });
```
Also add the API test: `GET /api/admin/foods?source=custom` returns only custom foods and needs admin.

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS** (app and api).
- [ ] **Step 5: Commit**: `git commit -am "feat: products and groups admin"`

### Task 23: Fineli data card and sync dialog

**Files:**
- Create: `apps/app/src/components/admin/FineliSyncCard.tsx`
- Modify: `apps/app/app/admin/index.tsx`
- Test: `apps/app/src/components/__tests__/FineliSyncCard.test.tsx`

**Interfaces:**
- Consumes: `GET /api/admin/fineli/syncs`, `POST /api/admin/fineli/sync`
- Produces `<FineliSyncCard />`:
  - **Last synced:** `lastSuccess.finishedAt`, formatted with `Intl.DateTimeFormat` in the current language (date and time), plus the Fineli version and counts. If there's no sync yet, it says "Never synced".
  - **Failure banner:** if the newest history row is `failed`, it shows a red banner with the time and error. The "last synced" time is unchanged.
  - **Sync with Fineli** opens a dialog with:
    - a short explanation: Fineli blocks automatic downloads, so download the package in this browser and choose it here
    - a link to Fineli's open-data page, opening in a new tab
    - a file picker for a `.zip`, via `expo-document-picker` on web
    - a "Start sync" button
  - While syncing, the button is disabled with a spinner. Once done, it shows the counts and refreshes the card.

- [ ] **Step 1: Write the failing tests**

```ts
it('shows the last successful sync time in the current language', () => { /* lang fi → Finnish date format */ });
it('a failed latest sync shows a banner but keeps last synced', () => { /* ... */ });
it('shows Never synced when there is no history', () => { /* ... */ });
it('uploads the chosen file and shows counts', async () => { /* mock picker + POST → 'added 4123' text */ });
```

- [ ] **Step 2: Run and see FAIL. Step 3: Implement. Step 4: Run and see PASS.**
- [ ] **Step 5: Commit**: `git commit -am "feat(app): fineli sync card with last-synced timestamp"`

### Task 24: PWA, local preview server and golden-path end-to-end test

**Files:**
- Create: `apps/app/public/manifest.json`, `apps/app/public/icons/` (192/512 PNG), `apps/app/workbox-config.js`, `e2e/golden-path.spec.ts`, `playwright.config.ts`
- Modify:
  - `apps/app/app/+html.tsx`: manifest link, theme colour `#F3E9D2`, service worker registration in production builds only
  - `apps/api/src/server.ts`: when `SERVE_WEB_DIST` is set, serve `apps/app/dist` statically with an SPA fallback to `index.html` for non-`/api` paths
  - root `package.json` scripts: `preview` builds the web app (`expo export -p web`), runs `workbox generateSW` and starts the API with `SERVE_WEB_DIST=1`; `e2e` runs Playwright
  - `README.md`
- Test: `e2e/golden-path.spec.ts`

**Interfaces:**
- Produces:
  - `pnpm preview` serves the app and API on one origin at `http://localhost:3001`.
  - Workbox config:
    - precaches the app shell and fonts
    - runtime caching `NetworkFirst` for `GET /api/recipes*` and `/api/groups`
    - no caching of `/api/admin/*` or `/api/auth/*`
  - README covers:
    - setup (`pnpm i`, `cp .env.example .env`, `pnpm db:up`, migrate, `seed:admin`)
    - downloading the Fineli package (put it in `data/`) and `import:fineli`
    - `pnpm dev` and `pnpm preview`
    - testing on the Android phone over Wi-Fi: open `http://<pc-ip>:3001`. PWA install, the service worker and the wake lock need a secure origin, so for local testing enable `chrome://flags/#unsafely-treat-insecure-origin-as-secure` with that URL on the phone. Real HTTPS comes with hosting later.

- [ ] **Step 1: Write the failing end-to-end test.** Run it against `pnpm preview`, with the test database migrated, the admin seeded and the Task 12 fixture imported via a Playwright `globalSetup`.

```ts
test('admin creates a recipe and a visitor finds it with filters', async ({ page }) => {
  await page.goto('/login'); /* sign in as seeded admin */
  await page.goto('/admin/recipes/new');
  /* title EN 'Berry quark' FI 'Marjarahka'; add ingredient via autocomplete 'musti' → first result; 100 g; one step; equipment none; save */
  await expect(page).toHaveURL(/\/recipes\/berry-quark/);
  await page.getByRole('button', { name: /sign out/i }).click();
  await page.goto('/?noCooking=1&kcalMax=300');
  await expect(page.getByText('Berry quark')).toBeVisible();
  await page.getByText('FI').first().click(); // language switch
  await expect(page.getByText('Marjarahka')).toBeVisible();
});
test('a viewed recipe opens offline', async ({ page, context }) => {
  await page.goto('/recipes/berry-quark'); await page.waitForLoadState('networkidle');
  await context.setOffline(true); await page.reload();
  await expect(page.getByText(/Berry quark|Marjarahka/)).toBeVisible();
});
```

- [ ] **Step 2: Run it and see FAIL.** Run: `pnpm preview` in one terminal, then `pnpm e2e`.
- [ ] **Step 3: Implement** the manifest, Workbox, static serving and README.
- [ ] **Step 4: Run `pnpm test` (all packages) and `pnpm e2e`. Expected: all PASS.**
- [ ] **Step 5: Check it manually on the phone** using the README steps. "Add to Home Screen" works and the recipe page stays awake.
- [ ] **Step 6: Commit**: `git commit -am "feat: pwa, local preview server, golden-path e2e"`
