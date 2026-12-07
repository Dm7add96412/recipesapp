export const NUTRIENTS = ['kcal', 'protein', 'carbs', 'sugar', 'fat', 'satFat', 'fibre', 'salt'] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export type Per100g = Record<Nutrient, number | null>;
export type NutrientValues = Record<Nutrient, number>;

export interface NutritionLine { grams: number | null; per100g: Per100g }
export type MissingLine =
  | { index: number; reason: 'no_grams' }
  | { index: number; reason: 'missing_nutrients'; nutrients: Nutrient[] };
export interface NutritionResult {
  total: NutrientValues;
  perServing: NutrientValues;
  incomplete: Nutrient[];
  missing: MissingLine[];
  perLine: Array<Record<Nutrient, number | null>>;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const zeros = (): NutrientValues => Object.fromEntries(NUTRIENTS.map((n) => [n, 0])) as NutrientValues;

export function calculateNutrition(lines: NutritionLine[], servings: number): NutritionResult {
  if (!(servings >= 1)) throw new RangeError('servings must be at least 1');
  const total = zeros();
  const incomplete = new Set<Nutrient>();
  const missing: MissingLine[] = [];
  const perLine = lines.map((line, index) => {
    const values = {} as Record<Nutrient, number | null>;
    const lacking: Nutrient[] = [];
    for (const n of NUTRIENTS) {
      const per = line.per100g[n];
      if (line.grams == null || per == null) {
        values[n] = null;
        incomplete.add(n);
        if (line.grams != null) lacking.push(n);
      } else {
        values[n] = round((line.grams * per) / 100);
        total[n] += values[n]!;
      }
    }
    if (line.grams == null) missing.push({ index, reason: 'no_grams' });
    else if (lacking.length) missing.push({ index, reason: 'missing_nutrients', nutrients: lacking });
    return values;
  });
  const perServing = zeros();
  for (const n of NUTRIENTS) {
    total[n] = round(total[n]);
    perServing[n] = round(total[n] / servings);
  }
  return { total, perServing, incomplete: NUTRIENTS.filter((n) => incomplete.has(n)), missing, perLine };
}
