import { it, expect } from 'vitest';
import { extractJson, parseImportedRecipe } from '../src/importJson';

it('extracts JSON wrapped in prose and code fences', () => {
  expect(extractJson('Here you go:\n```json\n{"a":1}\n```\nEnjoy!')).toEqual({ a: 1 });
  expect(extractJson('Sure! {"a":{"b":2}} hope it helps')).toEqual({ a: { b: 2 } });
});
it('throws a clear error when there is no JSON', () => {
  expect(() => extractJson('no json here')).toThrow(/no_json/);
});
it('flags unknown units instead of failing (Review Focus 5)', () => {
  const r = parseImportedRecipe(JSON.stringify({ title: { en: 'Toast', fi: 'Paahtoleipä' }, ingredients: [
    { name: 'salt', amount: 1, unit: 'ripaus' }, { name: 'butter', amount: 1, unit: 'rkl' }, { name: 'egg', amount: 2, unit: 'kpl' }],
    steps: [{ text: { en: 'Toast.', fi: 'Paahda.' } }] }));
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.draft.ingredients[0]).toMatchObject({ unit: null, needsAttention: true, originalText: '1 ripaus salt' });
  expect(r.draft.ingredients[1]).toMatchObject({ unit: 'tbsp', needsAttention: false });
  expect(r.draft.ingredients[2]).toMatchObject({ unit: 'portion', portionHint: 'kpl', needsAttention: false });
  expect(r.draft.servings).toBe(1);
});
it('flags a line with no amount', () => {
  const r = parseImportedRecipe(JSON.stringify({ title: { en: 'X' }, ingredients: [{ name: 'salt', amount: null, unit: null }], steps: [{ text: { en: 'Go.' } }] }));
  expect(r.ok && r.draft.ingredients[0]!.needsAttention).toBe(true);
});
it('reports path-specific errors', () => {
  const r = parseImportedRecipe('{"title":{"en":"X"},"ingredients":[],"steps":[]}');
  expect(r.ok).toBe(false);
  if (r.ok) return;
  expect(r.errors.join('\n')).toMatch(/ingredients/);
});
it('reports missing JSON as an error, not a crash', () => {
  const r = parseImportedRecipe('I could not do that.');
  expect(r.ok).toBe(false);
});

const oneIngredient = (ing: Record<string, unknown>) => {
  const r = parseImportedRecipe(JSON.stringify({ title: { fi: 'X' }, ingredients: [{ name: 'suola', ...ing }], steps: [{ text: { fi: 'Tee.' } }] }));
  if (!r.ok) throw new Error(r.errors.join('\n'));
  return r.draft.ingredients[0]!;
};

it.each([
  ['alle 0,5', 'tl', 0.5, 'tsp'],
  ['Alle 0,5 tl', null, 0.5, 'tsp'],
  ['noin 2', 'dl', 2, 'dl'],
  ['n. 2 dl', null, 2, 'dl'],
  ['1-2', 'rkl', 1.5, 'tbsp'],
  ['1–2 rkl', null, 1.5, 'tbsp'],
  ['about 100', 'g', 100, 'g'],
  ['less than 1/2 tsp', null, 0.5, 'tsp'],
  ['½', 'tl', 0.5, 'tsp'],
  ['0.5', 'tsp', 0.5, 'tsp'],
])('reads the amount %j (unit %j) as %d %s', (amount, unit, n, u) => {
  expect(oneIngredient({ amount, unit })).toMatchObject({ amount: n, unit: u, needsAttention: false });
});

it('reads a quantity left in the unit field', () => {
  expect(oneIngredient({ amount: null, unit: 'alle 0,5 tl' })).toMatchObject({ amount: 0.5, unit: 'tsp', needsAttention: false });
});

it('reads a quantity left in the note when there is no amount', () => {
  expect(oneIngredient({ amount: null, unit: null, note: { en: 'less than 0.5 tsp', fi: 'alle 0,5 tl' } }))
    .toMatchObject({ amount: 0.5, unit: 'tsp', needsAttention: false, note: { fi: 'alle 0,5 tl' } });
});

it('still flags amounts it cannot read', () => {
  expect(oneIngredient({ amount: 'ripaus', unit: null })).toMatchObject({ amount: null, needsAttention: true, originalText: 'ripaus suola' });
  expect(oneIngredient({ amount: null, unit: null, note: { fi: 'maun mukaan' } })).toMatchObject({ amount: null, needsAttention: true });
});
