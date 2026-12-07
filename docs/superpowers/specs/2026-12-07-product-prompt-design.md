# Fill a new product from an AI chat: design

Date: 2026-12-07 · Size: small change · Builds on: `2026-12-07-recipe-app-design.md`

## Intent
Adding a product means typing up to eight nutrition values by hand. The owner wants to give any chat assistant
whatever they have (label text, a product web page, a photo of the package), then paste the reply back and have the
new-product form filled in. Same spirit as the recipe import: no AI inside the app, no cost, copy-paste only.

## Goals
- A "Fill from AI" panel in the new-product form: **Copy prompt** → paste the reply → **Fill form**.
- The reply fills: name (EN and FI), brand, per-100 g values (kcal, protein, carbs, fat, sugar, saturated fat, fibre,
  salt), and optionally grams per dl and portions ("1 slice = 30 g").
- Works everywhere the form appears: Products page → New product, and the inline "Add as new product" dialog in the
  recipe editor and import draft.

## Non-goals
- No automatic saving. The form is filled; the owner reviews and presses Save as today.
- No AI calls, no external product database (Open Food Facts was considered and set aside, see Approaches).
- Editing existing products is unchanged (the panel is only on the new-product form).

## Anti-goals
- A value the label doesn't show must never become 0. Missing stays empty (required ones then block saving as today).
- A bad reply must never wipe what the owner already typed.

## Approaches
1. **Copy-paste prompt (picked by the owner).** Works for any product, including homemade bases; free; reuses the
   recipe import's JSON extraction.
2. Open Food Facts lookup by name or barcode: no copy-paste, but patchy Finnish coverage, crowd-sourced data and an
   external dependency.
3. Both, with the prompt as fallback: more to build; possible later.

## Decided
- **Prompt** (EN, like the recipe import prompt) asks for one JSON object:
  `{ name: {en, fi}, brand?, per100g: {kcal, protein, carbs, fat, sugar, satFat, fibre, salt}, gramsPerDl?, portions?: [{label: {en, fi}, grams}] }`.
  Rules in the prompt:
  - values per 100 g, converted when the label gives them per portion
  - kcal (not kJ)
  - salt in grams; when only sodium is given, salt = sodium × 2.5
  - null when unknown, never 0 as a guess
  - grams per dl only for pourable or scoopable foods
  - names in both languages
- **Parsing** lives in `packages/shared` next to the recipe import:
  - accepts the reply with surrounding chat text or a code fence (same `extractJson`)
  - decimal commas inside strings are tolerated
  - invalid input gives a short list of readable errors
- **Filling**:
  - parsed fields overwrite the form's fields; fields the reply leaves out stay as they were
  - on error, nothing changes and the errors are shown under the paste box

## Left to the builder
Panel placement and look within the form (collapsed by default), exact copy, portion key generation.
