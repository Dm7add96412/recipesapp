import { renderHook, act } from '@testing-library/react-native';
import { useScaledIngredients } from '../useScaledIngredients';
import { recipe, food } from '../../__fixtures__/recipe';

it('scales amounts by servings', async () => {
  const { result } = await renderHook(() => useScaledIngredients(recipe(), 3));
  expect(result.current[0]!.display).toEqual({ amount: 300, unit: 'g' });
});

it('cycles through reachable units only', async () => {
  const noDensity = recipe({ ingredients: [{ position: 0, food: food(), amount: 1, unit: 'tbsp', portionKey: null, grams: null, note: null }] });
  const { result } = await renderHook(() => useScaledIngredients(noDensity, 2));
  const seen = new Set<string>();
  for (let i = 0; i < 8; i++) { seen.add(result.current[0]!.display.unit); await act(async () => result.current[0]!.cycleUnit()); }
  expect(seen.has('g')).toBe(false);
  expect(seen).toEqual(new Set(['ml', 'dl', 'l', 'tsp', 'tbsp']));

  const dense = recipe({ ingredients: [{ position: 0, food: food({ conversion: { gramsPerDl: 50, portions: [] } }), amount: 1, unit: 'tbsp', portionKey: null, grams: 7.5, note: null }] });
  const r2 = await renderHook(() => useScaledIngredients(dense, 2));
  const units = r2.result.current[0]!.options.map((o) => o.unit);
  expect(units).toContain('g');
});

it('starts at the recipe unit and keeps the choice when servings change', async () => {
  const r = recipe({ ingredients: [{ position: 0, food: food({ conversion: { gramsPerDl: 100, portions: [] } }), amount: 1, unit: 'dl', portionKey: null, grams: 100, note: null }] });
  const { result, rerender } = await renderHook(({ s }: { s: number }) => useScaledIngredients(r, s), { initialProps: { s: 2 } });
  expect(result.current[0]!.display).toEqual({ amount: 1, unit: 'dl' });
  await act(async () => result.current[0]!.cycleUnit());
  const chosen = result.current[0]!.display.unit;
  expect(chosen).not.toBe('dl');
  await rerender({ s: 4 });
  expect(result.current[0]!.display.unit).toBe(chosen);
});
