# Multi-recipe import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One pasted AI answer can hold several recipes; the import page reviews them one after another.

**Architecture:** `packages/shared` learns to parse an array of recipes and the prompt asks for one. The app's
`ImportFlow` keeps a queue of drafts and shows them in `RecipeEditor` one at a time, using new `onSaved` and
`onSkip` hooks on the editor.

**Tech Stack:** TypeScript, zod, React Native (Expo web), Jest, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-multi-recipe-import-design.md`

## Global Constraints

- One recipe as a single JSON object must keep working exactly as today (owner's existing answers).
- `/api/admin/import/match` takes at most 100 names: one call per recipe.
- All new UI text in both `en.json` and `fi.json`.
- Commits only when the owner asks.

## Review Focus

- The AI wraps the array in prose or a ```json fence → still found (Task 1 test).
- An array with one invalid recipe → nothing imported, error names "Recipe 2" (Task 1 test).
- An empty array `[]` → a clear error, not a crash (Task 1 test).
- Back in the middle of a queue → paste step with the text kept; saved recipes stay saved (Task 2 test).
- A save that fails mid-queue → stays on that draft with the error, queue not advanced (Task 2 test).

---

### Task 1: Parse several recipes and ask for them

**Files:**
- Modify: `packages/shared/src/importJson.ts`, `packages/shared/src/prompts.ts`
- Test: `packages/shared/test/importJson.test.ts`, `packages/shared/test/prompts.test.ts`

**Interfaces:**
- Produces: `parseImportedRecipes(text: string): { ok: true; drafts: ImportDraft[] } | { ok: false; errors: string[] }`.
  `parseImportedRecipe` stays (single recipe) for existing callers.
- `extractJson` returns an array when the outermost JSON value is an array.

- [ ] **Step 1: Failing tests** in `importJson.test.ts`:
  - `parses an array of recipes in order`: two recipes → `drafts.map(d => d.title.en)` equals `['A', 'B']`.
  - `still parses a single recipe object` → one draft.
  - `finds an array inside prose and a code fence`.
  - `names the recipe in errors and imports nothing when one is invalid`: second has `ingredients: []` →
    `ok: false`, an error starting `Recipe 2: ingredients`.
  - `rejects an empty array` → `ok: false`, error `No recipes found in the answer.`
  - In `prompts.test.ts`: prompt matches `/several recipes/i` and `/JSON array/`; the example still parses as
    one object (existing test).
- [ ] **Step 2:** Run `pnpm exec vitest run` in `packages/shared`; the new tests fail.
- [ ] **Step 3:** Implement. `extractJson` takes the span from the first `{` or `[` (whichever comes first) to
  the matching last `}` or `]`. `parseImportedRecipes` validates each item with the existing per-recipe logic
  and prefixes errors with `Recipe N: ` only when there is more than one. Prompt rule:
  `- If the text has several recipes, reply with a JSON array with one object per recipe, in the same order.`
- [ ] **Step 4:** All shared tests pass; `pnpm exec tsc --noEmit` clean.

### Task 2: Review the drafts one after another

**Files:**
- Modify: `apps/app/src/components/editor/RecipeEditor.tsx`, `apps/app/src/components/editor/ImportFlow.tsx`,
  `apps/app/src/locales/en.json`, `apps/app/src/locales/fi.json`
- Test: `apps/app/src/components/__tests__/ImportPage.test.tsx`, `RecipeEditorSave.test.tsx`

**Interfaces:**
- Consumes: `parseImportedRecipes` (Task 1).
- `RecipeEditor` props gain `onSaved?: (saved: RecipeDetail) => void` (replaces opening the recipe page) and
  `onSkip?: () => void` (shows a Skip button after Back).

- [ ] **Step 1: Failing tests**:
  - RecipeEditorSave: `onSaved replaces opening the recipe page` (`mockReplace` not called, `onSaved` gets the
    saved recipe); `shows Skip only with onSkip`.
  - ImportPage (`apiSend` mocked: match → per recipe; POST → saved recipe):
    - `imports several recipes one after another`: paste 2 → "Recipe 1 of 2" + title A; Save → "Recipe 2 of 2",
      title B and `Saved “A”`; Save → `mockReplace('/admin')`. Match called twice, once per recipe.
    - `Skip drops a draft`: Skip on 1 of 2 → "Recipe 2 of 2", no POST made.
    - `a single recipe shows no counter and opens the saved recipe` (`/recipes/<slug>`).
    - `Back mid-queue returns to the paste step with the text kept`.
    - `a failed save keeps the same draft`: POST rejects → still "Recipe 1 of 2", error shown.
- [ ] **Step 2:** Run `pnpm exec jest` in `apps/app`; the new tests fail.
- [ ] **Step 3:** Implement. `ImportFlow` state: `queue: ImportDraftWithMatches[]`, `index`, `lastSaved?: string`.
  "Create drafts" parses, then `Promise.all` one match call per recipe. Editor gets `key={index}` so each draft
  starts fresh. Past the end → `router.replace('/admin')`. Texts: `import.progress` "Recipe {{n}} of
  {{count}}" / "Resepti {{n}}/{{count}}", `import.saved` "Saved “{{title}}”" / "Tallennettu: {{title}}",
  `app.skip` "Skip" / "Ohita".
- [ ] **Step 4:** App tests pass, `tsc --noEmit` clean; try a 2-recipe paste in the browser.
