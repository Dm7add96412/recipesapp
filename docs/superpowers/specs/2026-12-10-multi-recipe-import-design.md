# Importing several recipes at once

## Why

The owner wants to copy the import prompt once, paste several recipes into the AI chat, and bring the whole
answer into the app in one go, instead of one prompt and one paste per recipe.

## Approaches

- **A. One after another (chosen by the owner).** The drafts open in the editor in turn: "Recipe 1 of 3".
  Save moves on to the next one. Each recipe gets the usual review before it's saved.
- B. A list of drafts first, with per-recipe status and "Save all ready ones". Faster when most drafts are
  clean, but it needs a new screen. Not chosen.

## Design

**Prompt.** It asks for a JSON array with one object per recipe, in the order given. A single object is still
accepted, so one recipe works as before. The example stays a single recipe.

**Parsing (`packages/shared`).** The importer accepts an object or an array of objects. `extractJson` also
finds a top-level array. Errors name the recipe ("Recipe 2: ingredients: …") when there's more than one.
*(My call:)* if any recipe is invalid, nothing is imported and the errors are shown, so the owner can ask the
AI to fix that recipe and paste again.

**Matching.** One `/import/match` call per recipe (the endpoint takes at most 100 names), all made when
"Create drafts" is pressed, so moving to the next recipe is instant.

**Review, one after another (`ImportFlow`).**
- Above the editor: "Recipe 2 of 3". With one recipe this isn't shown.
- Footer: **Save** saves this recipe and opens the next draft. **Skip** (only with more than one recipe)
  drops this draft and opens the next one. **Back** returns to the paste step with the pasted text kept.
  Recipes already saved stay saved.
- After a save, the next draft shows "Saved “Pancakes”" at the top, so it's clear the previous save worked.
- *(My call:)* when the last recipe is saved or skipped, a multi-recipe import goes to the admin overview,
  where the recipe list is. A single-recipe import opens the saved recipe, as today.

**Editor.** `RecipeEditor` gets an optional `onSaved(recipe)` that replaces its default "open the recipe page",
and an optional `onSkip` that shows the Skip button.

## Not in scope

- Saving several recipes without reviewing each one (approach B).
- Detecting duplicates of recipes already in the app.
