import { z } from 'zod';
import { NUTRIENTS } from '../nutrition';
import { LANGS } from '../localized';
import { per100gSchema, portionSchema, equipmentSchema, categorySchema, unitSchema } from './domain';

const lt = z.object({ en: z.string().optional(), fi: z.string().optional() });
const langSchema = z.enum(LANGS as unknown as ['en', 'fi']);
const nutrientSchema = z.enum(NUTRIENTS);
const nutrientValues = z.object(
  Object.fromEntries(NUTRIENTS.map((n) => [n, z.number()])) as Record<(typeof NUTRIENTS)[number], z.ZodNumber>,
);

export const foodSummarySchema = z.object({
  id: z.string(),
  source: z.enum(['fineli', 'custom']),
  name: lt,
  brand: z.string().nullable(),
  per100g: per100gSchema,
  conversion: z.object({ gramsPerDl: z.number().nullable(), portions: z.array(portionSchema) }),
  groupIds: z.array(z.string()),
  retired: z.boolean(),
});
export type FoodSummary = z.infer<typeof foodSummarySchema>;

export const matchKindSchema = z.enum(['exact', 'prefix', 'word', 'partial', 'fuzzy']);
export type MatchKind = z.infer<typeof matchKindSchema>;
export const foodSearchResultSchema = foodSummarySchema.extend({ matchKind: matchKindSchema, score: z.number() });
export type FoodSearchResult = z.infer<typeof foodSearchResultSchema>;

export const importMatchResultSchema = z.object({
  name: z.string(),
  best: foodSummarySchema.nullable(),
  confident: z.boolean(),
  alternatives: z.array(foodSummarySchema),
});
export type MatchResult = z.infer<typeof importMatchResultSchema>;

export const missingLineSchema = z.union([
  z.object({ index: z.number(), reason: z.literal('no_grams') }),
  z.object({ index: z.number(), reason: z.literal('missing_nutrients'), nutrients: z.array(nutrientSchema) }),
]);

export const recipeNutritionSchema = z.object({
  perServing: nutrientValues,
  incomplete: z.array(nutrientSchema),
  missing: z.array(missingLineSchema),
});

export const recipeDetailSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: lt,
  intro: lt.optional(),
  notes: lt.optional(),
  servings: z.number(),
  totalMinutes: z.number(),
  activeMinutes: z.number().nullable(),
  chillMinutes: z.number(),
  equipment: z.array(equipmentSchema),
  category: categorySchema,
  tags: z.array(z.string()),
  nutrition: recipeNutritionSchema,
  missingLangs: z.array(langSchema),
  ingredients: z.array(
    z.object({
      position: z.number(),
      food: foodSummarySchema,
      amount: z.number(),
      unit: unitSchema,
      portionKey: z.string().nullable(),
      grams: z.number().nullable(),
      note: lt.nullable(),
    }),
  ),
  steps: z.array(z.object({ position: z.number(), text: lt, timerMinutes: z.number().nullable() })),
  updatedAt: z.string(),
});
export type RecipeDetail = z.infer<typeof recipeDetailSchema>;

export const recipeSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: lt,
  totalMinutes: z.number(),
  chillMinutes: z.number(),
  equipment: z.array(equipmentSchema),
  category: categorySchema,
  perServing: z.object({ kcal: z.number(), protein: z.number(), carbs: z.number() }),
  incomplete: z.array(nutrientSchema),
  missingLangs: z.array(langSchema),
});
export type RecipeSummary = z.infer<typeof recipeSummarySchema>;

export const syncCountsSchema = z.object({
  added: z.number().int(), updated: z.number().int(), unchanged: z.number().int(),
  retired: z.number().int(), recipesRecalculated: z.number().int(),
});
export type SyncCounts = z.infer<typeof syncCountsSchema>;

export const fineliSyncRecordSchema = z.object({
  id: z.string(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  status: z.enum(['running', 'succeeded', 'failed']),
  fineliVersion: z.string().nullable(),
  sourceFilename: z.string(),
  counts: syncCountsSchema.nullable(),
  error: z.string().nullable(),
});
export type FineliSyncRecord = z.infer<typeof fineliSyncRecordSchema>;

export const groupSummarySchema = z.object({
  id: z.string(), name: lt, fineliClass: z.string().nullable(), foodCount: z.number(),
});
export type GroupSummary = z.infer<typeof groupSummarySchema>;
