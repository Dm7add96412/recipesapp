import { z } from 'zod';
import { localizedTextSchema, optionalLocalizedTextSchema, type LocalizedText } from './localized';
import { normalizeUnit, type Unit } from './units';
import { equipmentSchema, categorySchema } from './schemas/domain';

export class ImportParseError extends Error {
  constructor(public code: 'no_json' | 'invalid_json') { super(code); }
}

export const importedRecipeSchema = z.object({
  title: localizedTextSchema,
  intro: optionalLocalizedTextSchema,
  notes: optionalLocalizedTextSchema,
  servings: z.number().int().min(1).default(1),
  totalMinutes: z.number().int().min(0).optional(),
  activeMinutes: z.number().int().min(0).optional(),
  chillMinutes: z.number().int().min(0).optional(),
  equipment: z.array(equipmentSchema).optional(),
  category: categorySchema.optional(),
  tags: z.array(z.string()).optional(),
  ingredients: z.array(z.object({
    name: z.string().trim().min(1),
    // A number, or text such as "alle 0,5" that readQuantity() turns into one.
    amount: z.union([z.number().positive(), z.string()]).nullable().optional(),
    unit: z.string().nullable().optional(),
    note: optionalLocalizedTextSchema,
  })).min(1),
  steps: z.array(z.object({ text: localizedTextSchema, timerMinutes: z.number().int().min(1).optional() })).min(1),
});
export type ImportedRecipe = z.infer<typeof importedRecipeSchema>;

export interface DraftIngredient {
  name: string;
  amount: number | null;
  unit: Unit | null;
  portionHint: string | null;
  note: LocalizedText | null;
  needsAttention: boolean;
  originalText: string;
}
export type ImportDraft = Omit<ImportedRecipe, 'ingredients'> & { ingredients: DraftIngredient[] };

export function extractJson(text: string): unknown {
  const fences = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1]!);
  // One code block per recipe: read them all, as one list.
  if (fences.length > 1) return fences.flatMap((f) => { const v = jsonIn(f); return Array.isArray(v) ? v : [v]; });
  return jsonIn(fences[0] ?? text);
}

function jsonIn(body: string): unknown {
  // An array (several recipes) or an object, whichever opens first. If the array span doesn't parse, it was
  // a bracket in the prose ("Here it is [translated]: {...}"), so fall back to the object.
  const span = (open: string, close: string) => {
    const start = body.indexOf(open);
    const end = body.lastIndexOf(close);
    return start < 0 || end <= start ? null : { start, text: body.slice(start, end + 1) };
  };
  const arr = span('[', ']');
  const obj = span('{', '}');
  const candidates = [arr, obj].filter((c): c is { start: number; text: string } => !!c).sort((x, y) => x.start - y.start);
  if (!candidates.length) throw new ImportParseError('no_json');
  for (const c of candidates) {
    try { return JSON.parse(c.text); } catch { /* try the next span */ }
  }
  throw new ImportParseError('invalid_json');
}

export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`);
}

// Words around an approximate amount: "alle 0,5 tl", "noin 2 dl", "about 100 g", "less than 1/2 tsp".
const QUALIFIERS = /^(?:alle|noin|n\.|n|max\.?|enintään|korkeintaan|vähintään|ainakin|yli|about|approx\.?|approximately|around|roughly|ca\.?|under|less than|up to|at most|at least|over|more than|~|<|>)\s*/i;
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const NUMBER = String.raw`(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])`;
const QUANTITY = new RegExp(String.raw`^${NUMBER}(?:\s*[-–]\s*${NUMBER})?\s*([\p{L}.]+)?`, 'u');

function toNumber(s: string): number {
  if (FRACTIONS[s] !== undefined) return FRACTIONS[s]!;
  const [a, b] = s.split('/');
  return b !== undefined ? Number(a) / Number(b) : Number(s.replace(',', '.'));
}

/**
 * Reads an amount written as text: the qualifier is dropped, a range gives its middle and a unit word
 * after the number is returned too. "Alle 0,5 tl" gives 0.5 and "tl". Null when there is no number.
 */
export function readQuantity(text: string): { amount: number; unit: string | null } | null {
  let t = text.trim().toLowerCase();
  for (let prev = ''; prev !== t;) { prev = t; t = t.replace(QUALIFIERS, ''); }
  const m = QUANTITY.exec(t);
  if (!m) return null;
  const amount = m[2] ? (toNumber(m[1]!) + toNumber(m[2])) / 2 : toNumber(m[1]!);
  return Number.isFinite(amount) && amount > 0 ? { amount, unit: m[3] ?? null } : null;
}

function readJson(text: string): { ok: true; json: unknown } | { ok: false; errors: string[] } {
  try {
    return { ok: true, json: extractJson(text) };
  } catch (e) {
    return { ok: false, errors: [e instanceof ImportParseError && e.code === 'invalid_json' ? 'The text contains broken JSON.' : 'No JSON found in the text.'] };
  }
}

export function parseImportedRecipe(text: string): { ok: true; draft: ImportDraft } | { ok: false; errors: string[] } {
  const read = readJson(text);
  return read.ok ? toDraft(read.json) : read;
}

/**
 * One recipe as an object, or several as an array. If any recipe is invalid nothing is imported, and with
 * several recipes each error starts with "Recipe N: ".
 */
export function parseImportedRecipes(text: string): { ok: true; drafts: ImportDraft[] } | { ok: false; errors: string[] } {
  const read = readJson(text);
  if (!read.ok) return read;
  const items = Array.isArray(read.json) ? read.json : [read.json];
  if (!items.length) return { ok: false, errors: ['No recipes found in the answer.'] };
  const drafts: ImportDraft[] = [];
  const errors: string[] = [];
  items.forEach((item, i) => {
    const r = toDraft(item);
    if (r.ok) drafts.push(r.draft);
    else errors.push(...r.errors.map((e) => (items.length > 1 ? `Recipe ${i + 1}: ${e}` : e)));
  });
  return errors.length ? { ok: false, errors } : { ok: true, drafts };
}

function toDraft(json: unknown): { ok: true; draft: ImportDraft } | { ok: false; errors: string[] } {
  const parsed = importedRecipeSchema.safeParse(json);
  if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
  const ingredients = parsed.data.ingredients.map((ing): DraftIngredient => {
    // The amount may be text, or missing with the quantity left in the unit or the note ("alle 0,5 tl").
    let amount = typeof ing.amount === 'number' ? ing.amount : null;
    let unitText = ing.unit ?? null;
    if (amount === null) {
      const sources = [typeof ing.amount === 'string' ? ing.amount : null, ing.unit, ing.note?.fi, ing.note?.en];
      for (const src of sources) {
        const q = src ? readQuantity(src) : null;
        if (!q) continue;
        amount = q.amount;
        if (!normalizeUnit(unitText) && normalizeUnit(q.unit)) unitText = q.unit;
        break;
      }
    }
    const norm = normalizeUnit(unitText);
    const originalText = [ing.amount ?? '', ing.unit ?? '', ing.name].filter((s) => s !== '').join(' ');
    return {
      name: ing.name,
      amount,
      unit: norm?.unit ?? null,
      portionHint: norm && norm.unit === 'portion' ? norm.hint : null,
      note: ing.note ?? null,
      needsAttention: amount === null || norm === null,
      originalText,
    };
  });
  return { ok: true, draft: { ...parsed.data, ingredients } };
}
