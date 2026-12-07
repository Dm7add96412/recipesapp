import type { RecipeDetail, FoodSummary } from '@recipes/shared';

const full = { kcal: 100, protein: 10, carbs: 5, sugar: 1, fat: 4, satFat: 2, fibre: 0, salt: 0.5 };

export function food(over: Partial<FoodSummary> = {}): FoodSummary {
  return {
    id: crypto.randomUUID(), source: 'fineli', name: { en: 'Cheese', fi: 'Juusto' }, brand: null,
    per100g: { ...full }, conversion: { gramsPerDl: null, portions: [] }, groupIds: [], retired: false, ...over,
  } as FoodSummary;
}

export function recipe(over: Partial<RecipeDetail> = {}): RecipeDetail {
  return {
    id: 'r1', slug: 'cheese-thing', title: { en: 'Cheese thing', fi: 'Juustojuttu' }, servings: 2,
    totalMinutes: 20, activeMinutes: 10, chillMinutes: 0, equipment: ['oven'], category: 'salty', tags: [],
    nutrition: { perServing: { ...full }, incomplete: [], missing: [] }, missingLangs: [],
    ingredients: [{ position: 0, food: food(), amount: 200, unit: 'g', portionKey: null, grams: 200, note: null }],
    steps: [{ position: 0, text: { en: 'Mix.', fi: 'Sekoita.' }, timerMinutes: null }],
    updatedAt: '2026-12-07T00:00:00.000Z', ...over,
  };
}
