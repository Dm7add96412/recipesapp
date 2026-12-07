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
    amount: z.number().positive().nullable().optional(),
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
    const norm = normalizeUnit(ing.unit);
    const amount = ing.amount ?? null;
    const originalText = [amount ?? '', ing.unit ?? '', ing.name].filter((s) => s !== '').join(' ');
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
