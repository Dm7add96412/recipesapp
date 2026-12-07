import { z } from 'zod';
import { localizedTextSchema } from './localized';
import { parseAmount } from './units';
import { NUTRIENTS, type Nutrient } from './nutrition';
import { extractJson, formatIssues, ImportParseError } from './importJson';

/** A number from an AI reply: a JSON number, or text like "10,0" / "1/2". Junk text is rejected, never NaN. */
const replyNumber = z.preprocess((v) => {
  if (typeof v !== 'string') return v;
  const n = parseAmount(v);
  return n === null ? v : n;
}, z.number().min(0));

export const productReplySchema = z.object({
  name: localizedTextSchema,
  brand: z.string().trim().min(1).nullable().optional(),
  per100g: z.object(
    Object.fromEntries(NUTRIENTS.map((n) => [n, replyNumber.nullable().optional()])) as Record<Nutrient, z.ZodOptional<z.ZodNullable<typeof replyNumber>>>,
  ),
  gramsPerDl: replyNumber.pipe(z.number().positive()).nullable().optional(),
  portions: z.array(z.object({ label: localizedTextSchema, grams: replyNumber.pipe(z.number().positive()) })).nullable().optional(),
});

/** What an AI reply fills into the new-product form. Absent optional parts are undefined (the form keeps its value). */
export interface ProductDraft {
  name: { en?: string; fi?: string };
  brand?: string;
  /** Every nutrient present; unknown ones are null, never 0. */
  per100g: Record<Nutrient, number | null>;
  gramsPerDl?: number | null;
  portions?: { label: { en?: string; fi?: string }; grams: number }[];
}

export function parseProductReply(text: string): { ok: true; product: ProductDraft } | { ok: false; errors: string[] } {
  let json: unknown;
  try {
    json = extractJson(text);
  } catch (e) {
    return { ok: false, errors: [e instanceof ImportParseError && e.code === 'invalid_json' ? 'The text contains broken JSON.' : 'No JSON found in the text.'] };
  }
  const parsed = productReplySchema.safeParse(json);
  if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
  const d = parsed.data;
  const per100g = Object.fromEntries(NUTRIENTS.map((n) => [n, d.per100g[n] ?? null])) as Record<Nutrient, number | null>;
  return {
    ok: true,
    product: {
      name: d.name,
      ...(d.brand ? { brand: d.brand } : {}),
      per100g,
      ...(d.gramsPerDl !== undefined ? { gramsPerDl: d.gramsPerDl } : {}),
      ...(d.portions ? { portions: d.portions } : {}),
    },
  };
}

const EXAMPLE = {
  name: { en: 'Quark, plain', fi: 'Maitorahka' },
  brand: 'Valio',
  per100g: { kcal: 69, protein: 12, carbs: 3.6, sugar: 3.6, fat: 0.2, satFat: 0.1, fibre: null, salt: 0.1 },
  gramsPerDl: 105,
  portions: [{ label: { en: '1 tub', fi: '1 purkki' }, grams: 250 }],
};

/** Prompt the owner copies into any chat assistant together with a label, a product page or a photo. */
export function buildProductPrompt(): string {
  return [
    'I will give you a food product: nutrition label text, a product web page, or a photo of the package.',
    'Reply with ONE JSON object only, in exactly this shape:',
    '',
    '```json',
    JSON.stringify(EXAMPLE, null, 2),
    '```',
    '',
    'Rules:',
    '- All nutrient values are per 100 g. If the label gives them per portion or per 100 ml, convert to per 100 g.',
    '- Energy is kcal, not kJ.',
    '- "salt" is salt in grams. If only sodium is given, salt = sodium × 2.5.',
    '- "satFat" is saturated fat, "fibre" is dietary fibre, "sugar" is total sugars, all in grams.',
    '- Use null for any value the source does not show. Never 0 as a guess: 0 only when the label says 0.',
    '- "name": the product name in English ("en") and Finnish ("fi"); translate if the source has only one.',
    '- "brand": the brand or manufacturer, or null.',
    '- "gramsPerDl": weight of one decilitre, only for pourable or scoopable foods (flour, milk, yoghurt, rice); otherwise null.',
    '- "portions": natural serving units the label mentions (1 slice, 1 bar, 1 tub) with their weight in grams; [] if none.',
    '- Use a dot as the decimal separator.',
    '',
    'The product:',
  ].join('\n');
}
