import { it, expect, describe } from 'vitest';
import { recipeIngredientInputSchema, recipeInputSchema, customFoodInputSchema, CATEGORIES, categorySchema } from '../src/schemas/domain';
import { foodSummarySchema } from '../src/schemas/api';

const fid = crypto.randomUUID();
const validRecipe = {
  title: { en: 'Cottage cheese pancakes' }, servings: 2, totalMinutes: 20, equipment: ['stovetop'], category: 'salty',
  tags: [' Protein ', 'protein'], ingredients: [{ foodId: fid, amount: 200, unit: 'g' }], steps: [{ text: { en: 'Mix.' } }],
};

it('requires portionKey exactly when unit is portion', () => {
  const base = { foodId: fid, amount: 1 };
  expect(recipeIngredientInputSchema.safeParse({ ...base, unit: 'portion' }).success).toBe(false);
  expect(recipeIngredientInputSchema.safeParse({ ...base, unit: 'g', portionKey: 'x' }).success).toBe(false);
  expect(recipeIngredientInputSchema.safeParse({ ...base, unit: 'portion', portionKey: 'medium' }).success).toBe(true);
});
it('accepts a valid recipe and normalizes tags and chill time', () => {
  const r = recipeInputSchema.parse(validRecipe);
  expect(r.tags).toEqual(['protein']);
  expect(r.chillMinutes).toBe(0);
});
it('rejects a recipe with no steps', () => {
  expect(recipeInputSchema.safeParse({ ...validRecipe, steps: [] }).success).toBe(false);
});
it('rejects unknown equipment and non-metric units', () => {
  expect(recipeInputSchema.safeParse({ ...validRecipe, equipment: ['grill'] }).success).toBe(false);
  expect(recipeInputSchema.safeParse({ ...validRecipe, ingredients: [{ foodId: fid, amount: 1, unit: 'cup' }] }).success).toBe(false);
});
it('requires the four core nutrients on custom foods', () => {
  const per100g = { kcal: 2, protein: 0, carbs: 0.5, fat: null, sugar: null, satFat: null, fibre: null, salt: null };
  expect(customFoodInputSchema.safeParse({ name: { en: 'Syrup' }, per100g }).success).toBe(false);
  const ok = customFoodInputSchema.parse({ name: { en: 'Syrup' }, per100g: { ...per100g, fat: 0 } });
  expect(ok.portions).toEqual([]); expect(ok.groupIds).toEqual([]);
});
it('food summary schema accepts a summary', () => {
  expect(foodSummarySchema.safeParse({ id: fid, source: 'custom', name: { en: 'Syrup' }, brand: null,
    per100g: { kcal: 2, protein: 0, carbs: 0, sugar: null, fat: 0, satFat: null, fibre: null, salt: null },
    conversion: { gramsPerDl: null, portions: [] }, groupIds: [], retired: false }).success).toBe(true);
});

describe('recipe categories', () => {
  it('are exactly salty and sweet', () => {
    expect(CATEGORIES).toEqual(['salty', 'sweet']);
    expect(categorySchema.safeParse('sweet').success).toBe(true);
    expect(categorySchema.safeParse('snack').success).toBe(false);
  });
});
