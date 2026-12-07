import { z } from 'zod';
import { localizedTextSchema, optionalLocalizedTextSchema } from '../localized';
import { UNITS } from '../units';
import { NUTRIENTS } from '../nutrition';

export const EQUIPMENT = ['oven', 'microwave', 'stovetop', 'blender'] as const;
export const CATEGORIES = ['breakfast', 'main', 'side', 'dessert', 'snack', 'drink', 'baking', 'other'] as const;
export const equipmentSchema = z.enum(EQUIPMENT);
export const categorySchema = z.enum(CATEGORIES);
export type Equipment = z.infer<typeof equipmentSchema>;
export type Category = z.infer<typeof categorySchema>;
export const unitSchema = z.enum(UNITS as unknown as [string, ...string[]]) as z.ZodType<(typeof UNITS)[number]>;

const nutrientValue = z.number().min(0).nullable();
export const per100gSchema = z.object(
  Object.fromEntries(NUTRIENTS.map((n) => [n, nutrientValue])) as Record<(typeof NUTRIENTS)[number], typeof nutrientValue>,
);

export const portionSchema = z.object({ key: z.string().min(1), label: localizedTextSchema, grams: z.number().positive() });

export const recipeIngredientInputSchema = z
  .object({
    foodId: z.uuid(),
    amount: z.number().positive(),
    unit: unitSchema,
    portionKey: z.string().min(1).optional(),
    note: optionalLocalizedTextSchema,
  })
  .refine((v) => (v.unit === 'portion') === (v.portionKey !== undefined), {
    message: 'portionKey is required for portion units and only for them',
    path: ['portionKey'],
  });
export type RecipeIngredientInput = z.infer<typeof recipeIngredientInputSchema>;

export const recipeStepInputSchema = z.object({
  text: localizedTextSchema,
  timerMinutes: z.number().int().min(1).optional(),
});

const tagsSchema = z
  .array(z.string())
  .default([])
  .transform((tags) => [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))])
  .pipe(z.array(z.string()).max(20));

export const recipeInputSchema = z.object({
  title: localizedTextSchema,
  intro: optionalLocalizedTextSchema,
  notes: optionalLocalizedTextSchema,
  servings: z.number().int().min(1).max(100),
  totalMinutes: z.number().int().min(0),
  activeMinutes: z.number().int().min(0).optional(),
  chillMinutes: z.number().int().min(0).default(0),
  equipment: z.array(equipmentSchema).refine((a) => new Set(a).size === a.length, 'Duplicate equipment'),
  category: categorySchema,
  tags: tagsSchema,
  ingredients: z.array(recipeIngredientInputSchema).min(1),
  steps: z.array(recipeStepInputSchema).min(1),
});
export type RecipeInput = z.infer<typeof recipeInputSchema>;
export type RecipeInputDraft = z.input<typeof recipeInputSchema>;

const required = z.number().min(0);
export const customFoodInputSchema = z.object({
  name: localizedTextSchema,
  brand: z.string().trim().min(1).optional(),
  per100g: z.object({
    kcal: required, protein: required, carbs: required, fat: required,
    sugar: nutrientValue, satFat: nutrientValue, fibre: nutrientValue, salt: nutrientValue,
  }),
  gramsPerDl: z.number().positive().nullable().optional(),
  portions: z.array(portionSchema).default([]),
  groupIds: z.array(z.uuid()).default([]),
});
export type CustomFoodInput = z.infer<typeof customFoodInputSchema>;

export const foodConversionPatchSchema = z.object({
  gramsPerDl: z.number().positive().nullable(),
  portions: z.array(portionSchema),
});
export type FoodConversionPatch = z.infer<typeof foodConversionPatchSchema>;

export const groupInputSchema = z.object({ name: localizedTextSchema });
export type GroupInput = z.infer<typeof groupInputSchema>;
