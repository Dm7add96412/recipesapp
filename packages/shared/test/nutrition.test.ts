import { it, expect } from 'vitest';
import { calculateNutrition, NUTRIENTS, type Per100g } from '../src/nutrition';

const full = (kcal: number): Per100g => ({ kcal, protein: 10, carbs: 5, sugar: 1, fat: 2, satFat: 1, fibre: 0, salt: 0.1 });

it('sums and divides by servings', () => {
  const r = calculateNutrition([{ grams: 200, per100g: full(100) }, { grams: 50, per100g: full(200) }], 2);
  expect(r.total.kcal).toBe(300);
  expect(r.perServing.kcal).toBe(150);
  expect(r.incomplete).toEqual([]);
  expect(r.missing).toEqual([]);
});
it('never counts missing grams as zero: whole line is unknown', () => {
  const r = calculateNutrition([{ grams: 100, per100g: full(100) }, { grams: null, per100g: full(500) }], 1);
  expect(r.total.kcal).toBe(100);
  expect(r.incomplete).toEqual([...NUTRIENTS]);
  expect(r.missing).toEqual([{ index: 1, reason: 'no_grams' }]);
  expect(r.perLine[1]!.kcal).toBeNull();
});
it('marks only the missing nutrient incomplete', () => {
  const r = calculateNutrition([{ grams: 100, per100g: { ...full(100), fibre: null } }], 1);
  expect(r.incomplete).toEqual(['fibre']);
  expect(r.missing).toEqual([{ index: 0, reason: 'missing_nutrients', nutrients: ['fibre'] }]);
});
it('handles an empty recipe', () => {
  expect(calculateNutrition([], 1).total.kcal).toBe(0);
});
it('rejects zero servings', () => {
  expect(() => calculateNutrition([], 0)).toThrow(RangeError);
});
