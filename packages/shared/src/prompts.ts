import { z } from 'zod';
import type { LocalizedText } from './localized';
import { extractJson, formatIssues } from './importJson';

const EXAMPLE = {
  title: { en: 'Blueberry quark bowl', fi: 'Mustikkarahkakulho' },
  intro: { en: 'A quick high-protein snack.', fi: 'Nopea proteiinipitoinen välipala.' },
  servings: 2,
  totalMinutes: 10,
  activeMinutes: 5,
  chillMinutes: 60,
  equipment: [],
  category: 'sweet',
  tags: ['protein', 'no-bake'],
  ingredients: [
    { name: 'rahka', amount: 250, unit: 'g' },
    { name: 'mustikka', amount: 1.5, unit: 'dl' },
    { name: 'hunaja', amount: 1, unit: 'tsp', note: { en: 'optional', fi: 'valinnainen' } },
    { name: 'kananmuna', amount: 1, unit: 'pcs' },
  ],
  steps: [
    { text: { en: 'Mix the quark and honey.', fi: 'Sekoita rahka ja hunaja.' } },
    { text: { en: 'Fold in the blueberries and chill.', fi: 'Kääntele mustikat joukkoon ja anna jäähtyä.' }, timerMinutes: 60 },
  ],
};

export function buildImportPrompt(): string {
  return [
    'Turn the recipe text I give you into JSON for my recipe app.',
    '',
    'Rules:',
    '- Write every text (title, intro, notes, steps, ingredient notes) in both English ("en") and Finnish ("fi").',
    '- Use only these units: g, kg, ml, dl, l, tsp, tbsp, pcs. Cups, ounces and other non-metric units are not allowed: convert them to metric.',
    '- Ingredient "name" is a plain food name (e.g. "raejuusto", "egg"), without amounts or preparation words. Put extra details in "note".',
    '- If an amount is unknown (e.g. "a pinch"), use "amount": null and "unit": null.',
    '- For an approximate amount ("alle 0,5 tl", "noin 2 dl", "1-2 rkl"), put the number in "amount" (for a range, the middle) and the unit in "unit", and keep the wording in "note" (e.g. "en": "less than", "fi": "alle").',
    '- Fill in "equipment" (any of: oven, microwave, stovetop, blender; empty list if no cooking is needed), "chillMinutes" (time in the fridge or resting) and "totalMinutes" when the text implies them.',
    '- "category" is either "salty" or "sweet".',
    '- Do not include nutrition values.',
    '- If the text has several recipes, reply with a JSON array with one object per recipe, in the same order.',
    '- Reply with JSON only, in exactly this shape:',
    '',
    JSON.stringify(EXAMPLE, null, 2),
    '',
    'Here is the recipe text:',
    '',
  ].join('\n');
}

export type RecipeTexts = {
  title: LocalizedText;
  intro?: LocalizedText;
  notes?: LocalizedText;
  steps: LocalizedText[];
  ingredientNotes: (LocalizedText | null)[];
};

type TextBearing = {
  title: LocalizedText;
  intro?: LocalizedText;
  notes?: LocalizedText;
  steps: Array<{ text: LocalizedText }>;
  ingredients: Array<{ note?: LocalizedText | null }>;
};

export function extractRecipeTexts(r: TextBearing): RecipeTexts {
  const t: RecipeTexts = {
    title: r.title,
    steps: r.steps.map((s) => s.text),
    ingredientNotes: r.ingredients.map((i) => i.note ?? null),
  };
  if (r.intro) t.intro = r.intro;
  if (r.notes) t.notes = r.notes;
  return t;
}

export function buildTranslationPrompt(texts: RecipeTexts): string {
  return [
    'Below is JSON with the texts of a recipe in English ("en") and Finnish ("fi").',
    'Fill in every missing or empty "en" or "fi" by translating from the other language.',
    'Keep existing texts as they are. Keep the arrays the same length and in the same order; leave null entries as null.',
    'Reply with JSON only, in the same shape.',
    '',
    JSON.stringify(texts, null, 2),
  ].join('\n');
}

const lt = z.object({ en: z.string().optional(), fi: z.string().optional() });
const textsSchema = z.object({
  title: lt,
  intro: lt.optional(),
  notes: lt.optional(),
  steps: z.array(lt),
  ingredientNotes: z.array(lt.nullable()),
});

export function parseTranslationResponse(
  text: string,
  expected: { steps: number; ingredients: number },
): { ok: true; texts: RecipeTexts } | { ok: false; errors: string[] } {
  let json: unknown;
  try {
    json = extractJson(text);
  } catch {
    return { ok: false, errors: ['No JSON found in the text.'] };
  }
  const parsed = textsSchema.safeParse(json);
  if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
  const errors: string[] = [];
  if (parsed.data.steps.length !== expected.steps) errors.push(`steps: expected ${expected.steps}, got ${parsed.data.steps.length}`);
  if (parsed.data.ingredientNotes.length !== expected.ingredients)
    errors.push(`ingredientNotes: expected ${expected.ingredients}, got ${parsed.data.ingredientNotes.length}`);
  return errors.length ? { ok: false, errors } : { ok: true, texts: parsed.data as RecipeTexts };
}

function merge(current: LocalizedText | undefined | null, incoming: LocalizedText | undefined | null, overwrite: boolean) {
  if (!incoming) return current ?? undefined;
  const out: LocalizedText = { ...(current ?? {}) };
  for (const l of ['en', 'fi'] as const) {
    const v = incoming[l]?.trim();
    if (v && (overwrite || !out[l])) out[l] = v;
  }
  return out.en || out.fi ? out : undefined;
}

export function applyRecipeTexts<T extends TextBearing>(r: T, texts: RecipeTexts, opts: { overwrite: boolean }): T {
  const o = opts.overwrite;
  return {
    ...r,
    title: merge(r.title, texts.title, o) ?? r.title,
    intro: merge(r.intro, texts.intro, o),
    notes: merge(r.notes, texts.notes, o),
    steps: r.steps.map((s, i) => ({ ...s, text: merge(s.text, texts.steps[i], o) ?? s.text })),
    ingredients: r.ingredients.map((ing, i) => {
      const note = merge(ing.note, texts.ingredientNotes[i], o);
      return note ? { ...ing, note } : ing;
    }),
  };
}
