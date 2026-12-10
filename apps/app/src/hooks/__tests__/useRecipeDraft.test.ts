import { renderHook, act } from '@testing-library/react-native';
import { useRecipeDraft } from '../useRecipeDraft';
import { recipe, food } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

beforeEach(async () => { await i18n.changeLanguage('en'); });

const cheese = food({ id: '6f1c2c2e-6c53-4c38-9a8c-0f4f3d3c1a11' });

function filled() {
  const h = renderHook(() => useRecipeDraft());
  return h;
}

it('toInput rejects lines without a food and lists the error', async () => {
  const { result } = await filled();
  await act(async () => {
    result.current.setTitle({ en: 'Cake' });
    result.current.setTotalText('30');
    result.current.addLine();
    result.current.updateLine(0, { amountText: '100', unit: 'g' });
    result.current.addStep();
    result.current.updateStep(0, { text: { en: 'Bake.' } });
  });
  const out = result.current.toInput();
  expect(out.ok).toBe(false);
  if (!out.ok) expect(out.errors).toContain('Ingredient 1: choose an ingredient');
});

it('amount accepts decimal comma', async () => {
  const { result } = await filled();
  await act(async () => {
    result.current.setTitle({ en: 'Cake' });
    result.current.setTotalText('30');
    result.current.setCategory('sweet');
    result.current.addLine();
    result.current.updateLine(0, { food: cheese, amountText: '1,5', unit: 'kg' });
    result.current.addStep();
    result.current.updateStep(0, { text: { en: 'Bake.' }, timerText: '25' });
  });
  const out = result.current.toInput();
  expect(out).toMatchObject({ ok: true, input: { ingredients: [{ foodId: cheese.id, amount: 1.5, unit: 'kg' }], steps: [{ text: { en: 'Bake.' }, timerMinutes: 25 }] } });
});

it('live nutrition updates when a line changes', async () => {
  const { result } = await filled();
  await act(async () => { result.current.addLine(); result.current.updateLine(0, { food: cheese, amountText: '200', unit: 'g' }); });
  expect(result.current.nutrition.total.kcal).toBe(200);
  await act(async () => { result.current.updateLine(0, { amountText: '300' }); });
  expect(result.current.nutrition.total.kcal).toBe(300);
});

it('loads an existing recipe and round-trips it to input', async () => {
  const r = recipe({ ingredients: [{ position: 0, food: cheese, amount: 200, unit: 'g', portionKey: null, grams: 200, note: { en: 'grated' } }] });
  const { result } = await renderHook(() => useRecipeDraft(r));
  const out = result.current.toInput();
  expect(out).toMatchObject({ ok: true, input: { title: r.title, servings: 2, totalMinutes: 20, activeMinutes: 10, equipment: ['oven'], ingredients: [{ foodId: cheese.id, amount: 200, unit: 'g', note: { en: 'grated' } }] } });
});

it('loads an import draft with matches: unconfident lines need attention and keep candidates', async () => {
  const other = food({ name: { en: 'Egg, boiled' } });
  const initial = {
    draft: {
      title: { en: 'Eggs' }, intro: undefined, notes: undefined, servings: 2, ingredients: [
        { name: 'cheese', amount: 100, unit: 'g' as const, portionHint: null, note: null, needsAttention: false, originalText: '100 g cheese' },
        { name: 'egg', amount: 2, unit: null, portionHint: 'kpl', note: null, needsAttention: true, originalText: '2 kpl egg' },
      ],
      steps: [{ text: { en: 'Cook.' } }],
    },
    matches: [
      { name: 'cheese', best: cheese, confident: true, alternatives: [] },
      { name: 'egg', best: other, confident: false, alternatives: [] },
    ],
  };
  const { result } = await renderHook(() => useRecipeDraft(initial));
  expect(result.current.draft.lines[0]).toMatchObject({ food: cheese, amountText: '100', unit: 'g', needsAttention: false });
  expect(result.current.draft.lines[1]).toMatchObject({ food: null, needsAttention: true, originalText: '2 kpl egg', candidates: [other] });
});

it('a found product is not flagged even when the amount could not be read', async () => {
  const pepper = food({ name: { fi: 'Mustapippuri' } });
  const initial = {
    draft: {
      title: { fi: 'Pippuri' }, intro: undefined, notes: undefined, servings: 1, ingredients: [
        { name: 'mustapippuri', amount: null, unit: null, portionHint: null, note: null, needsAttention: true, originalText: 'mustapippuri' },
      ],
      steps: [{ text: { fi: 'Tee.' } }],
    },
    matches: [{ name: 'mustapippuri', best: pepper, confident: true, alternatives: [] }],
  };
  const { result } = await renderHook(() => useRecipeDraft(initial));
  expect(result.current.draft.lines[0]).toMatchObject({ food: pepper, amountText: '', needsAttention: false });
});

it('moves and removes lines', async () => {
  const { result } = await filled();
  await act(async () => {
    result.current.addLine(); result.current.addLine();
    result.current.updateLine(0, { amountText: 'a' }); result.current.updateLine(1, { amountText: 'b' });
    result.current.moveLine(1, -1);
  });
  expect(result.current.draft.lines.map((l) => l.amountText)).toEqual(['b', 'a']);
  await act(async () => { result.current.removeLine(0); });
  expect(result.current.draft.lines.map((l) => l.amountText)).toEqual(['a']);
});

it('editing a recipe keeps amounts exactly (no display rounding written back)', async () => {
  const r = recipe({ ingredients: [
    { position: 0, food: cheese, amount: 0.25, unit: 'tsp', portionKey: null, grams: null, note: null },
    { position: 1, food: cheese, amount: 12.5, unit: 'g', portionKey: null, grams: 12.5, note: null },
    { position: 2, food: cheese, amount: 0.125, unit: 'l', portionKey: null, grams: null, note: null },
  ] });
  const { result } = await renderHook(() => useRecipeDraft(r));
  const out = result.current.toInput();
  expect(out.ok && out.input.ingredients.map((i) => i.amount)).toEqual([0.25, 12.5, 0.125]);
});
