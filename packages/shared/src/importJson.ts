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
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const body = fenced?.[1] ?? text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new ImportParseError('no_json');
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    throw new ImportParseError('invalid_json');
  }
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

export function parseImportedRecipe(text: string): { ok: true; draft: ImportDraft } | { ok: false; errors: string[] } {
  let json: unknown;
  try {
    json = extractJson(text);
  } catch (e) {
    return { ok: false, errors: [e instanceof ImportParseError && e.code === 'invalid_json' ? 'The text contains broken JSON.' : 'No JSON found in the text.'] };
  }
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
