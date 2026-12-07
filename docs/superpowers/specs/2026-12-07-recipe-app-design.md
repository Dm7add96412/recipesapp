# Recipe App — Design

Date: 2026-12-07
Status: approved by owner 2026-12-07 (build plan requested). Hosting deferred: this phase is local development only.

## Intent

A personal recipe app that the owner uses mainly while cooking on an Android phone, and edits mainly from a desktop browser. Recipes show ingredients, steps and nutrition, and can be found with filters such as "under 300 kcal, no cooking, no egg". Nutrition comes from real data: the Finnish food composition database Fineli, plus the owner's own products (a specific sugar-free syrup or protein powder) entered by hand.

The app should cost nothing to run, stay fast, and recipe pages should look a little like pages of an old cookbook.

## Goals

- One codebase and one app. Anyone with the URL can view recipes. Only the owner (a single admin account) can add, edit and delete recipes and products.
- Filters on calculated nutrition, equipment, chill time, total time, and included or excluded ingredients.
- Ingredient search that suggests matches as you type, drawing on both Fineli foods and the owner's own products.
- Metric units only, with conversion between tsp, tbsp, dl, ml and grams wherever it is possible.
- Nutrition calculated by code from stored per-100 g values. It is never typed in by hand per recipe and never guessed.
- Works well in the kitchen: recipes are cached for offline use and the screen stays on.

## Non-goals

- AI features inside the app that cost money. (The owner decided against paid AI. Text-to-recipe works by copying a prompt into any free chat assistant; see "Recipe import from text".)
- Native app store releases (iOS or Play Store).
- Multiple users, sign-up, or per-user data.
- US or imperial units (cups, oz, °F).
- Recipe photos (the owner decided against them).
- Paid or external translation services. Translations are done for free through the copy-prompt flow.
- Any animation on recipe pages, page flips included. The look is static.
- Deployment or hosting work in this phase.
- *(My call, not discussed:)* shopping lists, meal planning, ratings, comments, sharing tools.

## Anti-goals (failure even if it works)

- Any recurring cost. Every service used must stay within its free tier at this scale.
- A heavy, slow UI: big textures, many web fonts, or heavy animation.
- Nutrition numbers that are made up, or that silently drift away from the ingredient data.

## Constraints

- **Cost:** $0.
- **Hosting is deferred:** the owner will decide it later. This phase targets local development only: Postgres in Docker, the Hono API on Node and the Expo web dev server. The code must not depend on any one host. The earlier plan (Cloudflare Pages + Neon) remains the likely target, but nothing is built for it yet.
- **Owner's device:** Android with Chrome. The app is installed with "Add to Home Screen" as a PWA, so there is no app store and no app install.
- **Fineli's website** is behind a Cloudflare bot check: scripted requests to its API and Swagger spec got HTTP 403. The design therefore must not depend on calling the Fineli API from the server.
- **Fineli data licence:** CC BY 4.0. The app must show an attribution line ("Nutrition data: Fineli, Finnish Institute for Health and Welfare (THL)"). Verify the exact wording from the download.
- **Database size is fine:** about 1,500 basic foods with around 10 nutrient columns each is a few MB, well within Neon's free storage (0.5 GB at the time of writing).

## Approaches considered

1. **Chosen: a web app installed as a PWA.** One Expo (React Native) codebase is built for the web and installed on the phone with "Add to Home Screen". The Hono API and Postgres back it. Hosting is decided later (likely free Cloudflare Pages + Neon). It costs $0, and native apps can still be built later from the same code.
2. **Rejected: the same, with the API on Render's free Node hosting.** Also $0, but the API sleeps after 15 minutes idle, so the first request takes 30–60 seconds. That is bad in the kitchen.
3. **Rejected: native apps now.** iOS needs an Apple developer account at $99 a year. Nothing in this app needs native features that a PWA can't provide.

Also decided earlier: one app with an admin login rather than separate "control" and "cooking" apps, because two apps would double the work for almost no gain.

## Decided by the owner

- **Stack:** TypeScript throughout. Expo with Expo Router for the app. Hono for the API, with Zod schemas shared between app and API. PostgreSQL in a Docker container during development (production database decided with hosting). Better Auth, self-hosted.
- **Nutrition source:** Fineli, with the foods copied into our own database. Plus custom products entered by hand.
- **Units:** metric only.
- **Filters:** kcal, carbs and protein per serving (min/max); equipment; chill time; total time; must-include ingredients; excluded ingredients ("no egg", "no cottage cheese").
- **Look:** static and light. Recipe pages look a little like old cookbook pages without slowing the app down. No page flips or other page animation.
- **Users:** one admin account. Recipes are public to anyone with the URL.
- **Device:** Android, the owner's own phone only, for now.
- **No photos.**
- **Languages:** the interface and the recipes are both in English and Finnish. English is the default.
- **Fineli sync:** a manual "Sync with Fineli" button in the admin panel, showing when the last sync happened.
- **Existing recipes:** the owner has recipes ready and will provide them later (format not known yet).

## Language *(my calls within the owner's decision)*

- The interface uses i18n string files (`en`, `fi`), with English as the default and a language switch in the header. The choice is remembered on the device.
- Food names follow the interface language: `name_en` in English, falling back to `name_fi` when there's no English name. Search always covers both names.
- Recipe text is stored in both languages: title, intro, notes, every step, and ingredient notes. Each is a `{ en, fi }` pair.
  - Saving needs at least one language for each text, so a recipe can be saved before its translation is ready.
  - If the reader's language is missing, the other language is shown with a small "FI"/"EN" marker. The admin recipe list shows which recipes still lack a translation.
- **Free translation (copy prompt, same idea as recipe import):**
  - The import prompt asks the chat assistant to write every text in both English and Finnish at once, so imported recipes arrive fully translated.
  - The editor has a **Copy translation prompt** button for recipes typed by hand or edited later. It copies the current recipe text with an instruction to fill in the missing language. The answer is pasted back and only fills empty fields, unless the admin ticks "overwrite".
  - The editor shows English and Finnish fields side by side, so translations can also be written or corrected by hand.
  - No translation API, so no cost and no account.
- Recipe title search covers both languages.
- Units and their abbreviations are translated (tl/rkl/dl in Finnish, tsp/tbsp/dl in English).

## Existing recipes

- These are not part of the first build. Once the owner provides them, an import step is planned to match their format (e.g. a script that creates draft recipes and flags ingredients it couldn't match).
- Until then, the recipe editor is how recipes get in.

## Recipe import from text (owner chose the copy-prompt approach)

Goal: turn any pasted recipe text, however messy, into a tidy recipe draft at no cost.

- **Copy prompt.** The admin "Import recipe" page has a **Copy prompt** button. The prompt is a fixed instruction text, kept in `packages/shared`. It describes the recipe JSON format generated from the same Zod schema the API uses, with an example, and asks for:
  - metric units only
  - every text written in both English and Finnish
  - ingredient names written plainly (e.g. "raejuusto", "egg")
  - filter fields filled in where the text implies them (equipment, chill time, total time)
  - no nutrition values
- **Paste and validate.** The owner pastes the prompt and their text into any chat assistant, then pastes the assistant's JSON answer into the import box. The app:
  - tolerates code fences or extra text around the JSON
  - validates it with Zod
  - shows clear errors if it doesn't fit
- **Draft review.** A valid import opens as an unsaved draft in the normal recipe editor:
  - each ingredient is pre-matched with the food search (best match pre-selected, with alternatives one tap away)
  - ingredients without a confident match are flagged and offer "Add as new product"
  - units are checked for convertibility
  - nutrition is calculated by our code as usual
- **No cost or external calls.** The app itself makes no external calls for this.
- **Later options:**
  - the same import box will be used for the owner's existing recipes
  - a one-click Cloudflare Workers AI button can be added later to produce the same JSON

## Fineli sync (manual)

- Fineli publishes new releases rarely (roughly yearly or less often). Syncing is always manual, and there is no scheduled job.
- The admin panel has a **Fineli data** card showing:
  - the time of the last successful sync, plus the Fineli release/version if the package states one
  - the counts from that sync (added, updated, retired, recipes recalculated)
  - a **Sync with Fineli** button
- **The button can't download from Fineli by itself,** because Fineli's site blocks requests made by scripts (Cloudflare bot check).
  - Pressing **Sync with Fineli** opens a dialog with a link to Fineli's open-data download page and a file picker.
  - The admin downloads the package in the browser, picks it, and the API runs the import.
  - *(Builder's call:)* the builder may first try a direct server download and fall back to the upload when it's blocked. The upload path must exist either way.
- Each sync is recorded in a `fineli_syncs` table:
  - started and finished time
  - status (`running` / `succeeded` / `failed`)
  - Fineli version
  - the counts
  - error text if it failed
- The card shows the latest successful row. A failed sync is shown too, but never replaces the "last synced" time.
- The import runs in one transaction: a failed sync changes nothing.
- The same import logic also runs from the command line (`pnpm import:fineli <zip>`) for the first database seed.
- *(Note for hosting later:)* parsing a zip with about 4,000 foods is fine on Node but may exceed a free serverless CPU limit. Revisit when hosting is chosen.

## Design

### Repository layout (my call)

A pnpm workspace monorepo:

- `apps/app`: the Expo app (web is the primary target).
- `apps/api`: the Hono API, running on Node. The app setup is kept separate from the Node server entry so another runtime can be added when hosting is chosen.
- `packages/shared`: Zod schemas, unit conversion, nutrition calculation and filter types, used by both the app and the API.
- `docker-compose.yml`: local Postgres (with the `pg_trgm` extension).

### Data model

**foods**: one table for Fineli foods and custom products.
- `id`, `source` (`fineli` | `custom`), `fineli_id` (nullable, unique)
- `name_fi`, `name_en` (nullable), `brand` (nullable, for custom products)
- Groups: many-to-many through `food_groups (food_id, group_id)`, so cottage cheese can be in both "cottage cheese" and "dairy". *(My call.)*
- `retired_at` (nullable): set when a Fineli food disappears from a new release. Retired foods are kept so recipes using them keep working, but are hidden from search.
- Per 100 g: `energy_kcal`, `protein_g`, `carbs_g`, `sugar_g`, `fat_g`, `sat_fat_g`, `fibre_g`, `salt_g`
- `grams_per_dl` (nullable; enables volume ↔ weight conversion)
- `portions`: a list of named portions with grams, e.g. "medium egg = 55 g", "piece = 30 g"
- `created_at`, `updated_at`

**ingredient_groups**: used for "exclude egg" style filters. Examples: egg, cottage cheese, nuts, dairy.
- `id`, `name`
- First seeded from Fineli's food classes where they map cleanly. The admin can create, rename and assign groups.

**recipes**
- `id`, `slug`, `title` `{en, fi}`, `intro` `{en, fi}` (short text), `servings`
- `total_minutes`, `active_minutes`, `chill_minutes`. Chill/rest time is kept separate, e.g. "fridge 60 min".
- `equipment`: a set from {`oven`, `microwave`, `stovetop`, `blender`}. An empty set means "no cooking".
- `category`: salty or sweet (owner's choice, 2026-12-07), and free `tags`
- `notes` `{en, fi}` (optional)
- Cached nutrition per serving: `kcal`, `carbs_g`, `protein_g`, `fat_g`, `sugar_g`, `fibre_g`, `salt_g`. These are recalculated on every recipe save and whenever a food used by the recipe changes. They exist so filters are plain SQL range queries.
- `nutrition_complete` (boolean) and `nutrition_missing` (list of ingredient lines and nutrients that couldn't be counted). See "Missing nutrition data" below.

**recipe_ingredients**
- `recipe_id`, `position`, `food_id`
- `amount` and `unit`, as entered (`g`, `kg`, `ml`, `dl`, `l`, `tsp`, `tbsp`, `pcs` or a named portion)
- `grams`: resolved weight, stored. If the unit can't be converted to grams, it is null and the editor warns.
- `note` `{en, fi}` (e.g. "room temperature")

**recipe_steps**
- `recipe_id`, `position`, `text` `{en, fi}`, optional `timer_minutes`

### Units

All conversion lives in `packages/shared`:

- Volume ↔ volume always works: tsp = 5 ml, tbsp = 15 ml, dl = 100 ml, l = 1000 ml.
- Volume ↔ weight needs `grams_per_dl`. Pieces/portions ↔ weight needs a matching `portions` entry.
- If a conversion isn't possible, the unit picker doesn't offer it.
- In the cooking view each ingredient line can switch between the units available for it, for example "2 tbsp ↔ 30 ml ↔ 18 g".
- Fineli's own portion and unit data (if the download includes it, which is expected but not yet verified) pre-fills `portions` and `grams_per_dl`. The admin fills these in for custom products.

### Missing nutrition data *(my call)*

- A recipe can be saved even when an ingredient can't be converted to grams, or a food lacks a nutrient value. The editor warns but doesn't block.
- Missing values are never counted as 0. The recipe is marked `nutrition_complete = false` and lists what's missing.
- The recipe card and Nutrition tab show the numbers as "at least X" with an "incomplete" marker.
- Nutrition filters only match recipes whose data for that nutrient is complete, because there is no way to show that an incomplete recipe is under 300 kcal.

### Fineli import logic

- This is shared by the admin **Sync with Fineli** button and the CLI. It reads the package's CSV files and upserts into `foods` by `fineli_id`. It maps the nutrients to our columns and the food classes to ingredient groups, and fills in portions.
- **Basic ingredients only (owner's decision):** only rows with `FOODTYPE = FOOD` are imported (1,527 in Release 20). Fineli's 2,711 `DISH` rows (apple pie, casseroles and similar) are skipped.
- Ingredient groups come from Fineli's ingredient class (`IGCLASS`, e.g. egg, berries, unripened cheese).
- Portions come from `KPL_S`/`KPL_M`/`KPL_L` (piece sizes), and `grams_per_dl` from `DL` (or derived from `RKL`/`TL`).
- - It can be re-run safely. It never touches custom products. *(My calls:)*
  - Nutrient values always come from Fineli, and affected recipes are recalculated automatically. The script prints which recipes changed.
  - The admin's edits to portions, `grams_per_dl` and group membership on Fineli foods are stored separately and always win over imported values.
  - Foods missing from a new release are marked retired, not deleted.
- **First build task:** download the package and confirm its file layout. If it differs a lot from what is expected (for example, no portion data), report back before going further.

### Ingredient search (autocomplete)

- `GET /foods/search?q=` searches `name_fi` and `name_en` with a `pg_trgm` index. Results are ranked with prefix matches first, then similarity, and custom products get a small boost. Limit 10.
- The client starts at 2 characters and waits 250 ms after the last keystroke (debounce). Each result shows a source badge ("Fineli" / "My product").
- Desktop: arrow keys plus Enter to pick a result.
- *(Builder's call:)* how to treat ä/ö. Typing "maito" must find "maito". Ideally "jaatelo" would also find "jäätelö".

### Filters

- These map directly to query parameters handled with SQL on the `recipes` table:
  - per-serving min/max for kcal, carbs and protein
  - `equipment`: "any of" the selected items, or "no cooking" meaning the set is empty
  - `max_chill_minutes`, `max_total_minutes`
  - `include`: food or group ids that must appear in the recipe
  - `exclude`: food or group ids that must not appear
  - text search on the title
- Excluding a group excludes every food in that group.
- The include/exclude pickers use the same autocomplete as above, and also list groups.

### API (Hono, Zod-validated)

- **Public:**
  - list recipes with filters
  - get a recipe by slug
  - food search
  - list groups
- **Admin only (Better Auth session):**
  - create, update and delete recipes
  - create, update and delete custom foods
  - edit groups
  - edit portions and `grams_per_dl` on any food, including Fineli foods
  - Fineli sync: upload the package and run the import; get sync status and history
- **Better Auth:**
  - email + password
  - sign-up disabled
  - the single admin account is created by a seed script

### App screens

- **Recipe list:** the filter panel (a bottom sheet on the phone, a sidebar on desktop) and recipe cards showing kcal and protein per serving, total time and equipment icons.
- **Recipe page**, with three tabs:
  - **Ingredients:** a servings stepper scales amounts, and units can be switched per ingredient.
  - **Steps:** large text, one step at a time or as a list, and a tap starts the step's timer.
  - **Nutrition:** per serving and for the whole recipe, with a per-ingredient breakdown.
- **Admin** (visible only when logged in):
  - recipe editor with ingredient autocomplete, a live nutrition preview and unconvertible units flagged
  - **Ingredient not found:** when the admin types an ingredient that search can't find, the editor offers "Add as new product" right there. A short form asks for the name, nutrition per 100 g (kcal, protein, carbs, sugar, fat, saturated fat, fibre, salt), and optionally grams per dl and portions. Once saved, the product goes straight into the recipe line and into the foods table for future use. Nothing is guessed.
  - custom product editor
  - group manager
  - Fineli data card with the last-synced time and the Sync button
  - import recipe from text, and copy/paste translation prompt
  - login page
- **Attribution:** a Fineli attribution line in the footer or about page.

### Offline and kitchen use

- TanStack Query, with its cache persisted to browser storage (IndexedDB). Recipes that have been viewed open without a connection.
- A service worker caches the app shell so the PWA starts offline.
- On the recipe page, the Screen Wake Lock API keeps the screen on while cooking.

### Look

- **Theme:** NativeWind (Tailwind) plus react-native-reusables components, themed rather than heavily customised.
- **Recipe pages:** a warm parchment background colour (CSS colour or gradient, at most one small tiling texture), dark brown "ink" text and a thin double rule border.
- **Fonts:** a serif font for headings and body (one family, two weights, e.g. Libre Baskerville or EB Garamond) and a simple ornamental divider between sections.
- **Rest of the app:** list, filters and admin stay clean and plain.
- **Budget:** static pages with no page-flip or other page animation, and no more than two web font files.

### Local development (this phase)

- **Local:**
  - `docker compose up` starts Postgres
  - Drizzle migrations
  - the Hono API on Node
  - Expo web dev server
  - `DATABASE_URL` points at the container
- The API is served under `/api` on the same origin as the app: the Expo dev server proxies `/api` to the Hono server. This keeps Better Auth cookies first-party and needs no CORS. Keep that shape so hosting later can serve both from one origin.
- All database access goes through Drizzle, so switching to a hosted Postgres later only changes the driver and the connection string.
- Hosting and deployment: deferred, out of scope for this phase.

## Left to the builder

- The exact Fineli column-to-field mapping, once the download is inspected.
- Search ranking details and how ä/ö are handled.
- The exact equipment list beyond oven, microwave, stovetop and blender.
- Component-level UI structure, icon set, and exact colours and fonts within the "light" budget.
- Whether the Steps tab defaults to one step at a time or the full list.
- Test strategy. Unit conversion and nutrition calculation in `packages/shared` must be covered by tests.
