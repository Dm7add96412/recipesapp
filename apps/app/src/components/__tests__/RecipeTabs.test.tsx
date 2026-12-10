import { render, screen, fireEvent } from '@testing-library/react-native';
import { IngredientsTab } from '../recipe/IngredientsTab';
import { StepsTab } from '../recipe/StepsTab';
import { NutritionTab } from '../recipe/NutritionTab';
import { recipe, food } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

beforeEach(async () => { await i18n.changeLanguage('en'); });

it('formats amounts in Finnish', async () => {
  await i18n.changeLanguage('fi');
  const r = recipe({ ingredients: [{ position: 0, food: food(), amount: 1.5, unit: 'dl', portionKey: null, grams: null, note: null }] });
  await render(<IngredientsTab recipe={r} servings={2} />);
  expect(screen.getByText('1,5 dl')).toBeTruthy();
});

it('tapping an amount cycles its unit', async () => {
  const r = recipe({ ingredients: [{ position: 0, food: food(), amount: 1, unit: 'dl', portionKey: null, grams: null, note: null }] });
  await render(<IngredientsTab recipe={r} servings={2} />);
  await fireEvent.press(screen.getByText('1 dl'));
  expect(screen.queryByText('1 dl')).toBeNull();
});

it('Nutrition tab marks incomplete nutrients and lists missing lines', async () => {
  const almond = food({ name: { en: 'Almond flour' }, per100g: { kcal: 600, protein: 20, carbs: 10, sugar: 4, fat: 50, satFat: 4, fibre: null, salt: 0 } as never });
  const cheese = food();
  const r = recipe({
    ingredients: [
      { position: 0, food: almond, amount: 2, unit: 'dl', portionKey: null, grams: null, note: null },
      { position: 1, food: cheese, amount: 100, unit: 'g', portionKey: null, grams: 100, note: null },
    ],
  });
  await render(<NutritionTab recipe={r} />);
  expect(screen.getAllByText(/^≥/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/incomplete/).length).toBeGreaterThan(0);
  expect(screen.getByText('2 dl Almond flour: weight unknown')).toBeTruthy();
});

it('Nutrition tab toggles between per serving and whole recipe', async () => {
  await render(<NutritionTab recipe={recipe()} />);
  // 200 g cheese at 100 kcal/100 g, 2 servings → 100 kcal per serving, 200 total
  expect(screen.getByText('100 kcal')).toBeTruthy();
  await fireEvent.press(screen.getByText('Whole recipe'));
  expect(screen.getByText('200 kcal')).toBeTruthy();
});

const cell = (id: string) => screen.getByTestId(id).props.children;

it('Nutrition tab shows a by-ingredient table with columns that follows per serving / whole recipe', async () => {
  await render(<NutritionTab recipe={recipe()} />);
  expect(screen.getByText('Ingredient')).toBeTruthy(); expect(screen.getByText('Carbs')).toBeTruthy(); expect(screen.getByText('Total')).toBeTruthy();
  for (const h of ['Energy', 'Protein', 'Fat', 'Salt']) expect(screen.getAllByText(h)).toHaveLength(2); // summary table + column
  expect(screen.getByText('200 g Cheese')).toBeTruthy();
  // 200 g at 100 kcal, 10 g protein, 5 g carbs, 4 g fat, 0.5 g salt per 100 g; 2 servings.
  expect(['kcal', 'protein', 'carbs', 'fat', 'salt'].map((n) => cell(`breakdown-0-${n}`))).toEqual(['100', '10', '5', '4', '0.5']);
  expect(cell('breakdown-total-kcal')).toBe('100');
  await fireEvent.press(screen.getByText('Whole recipe'));
  expect(['kcal', 'protein', 'carbs', 'fat', 'salt'].map((n) => cell(`breakdown-0-${n}`))).toEqual(['200', '20', '10', '8', '1']);
  expect(cell('breakdown-total-salt')).toBe('1');
});

it('Nutrition table shows – for a value it cannot count and ≥ in an incomplete total', async () => {
  const almond = food({ name: { en: 'Almond flour' } });
  const r = recipe({ servings: 1, ingredients: [
    { position: 0, food: almond, amount: 2, unit: 'dl', portionKey: null, grams: null, note: null },
    { position: 1, food: food(), amount: 100, unit: 'g', portionKey: null, grams: 100, note: null },
  ] });
  await render(<NutritionTab recipe={r} />);
  expect(cell('breakdown-0-kcal')).toBe('–');
  expect(cell('breakdown-1-kcal')).toBe('100');
  expect(cell('breakdown-total-kcal')).toBe('≥ 100');
});

it('shows a language badge for fallback step text', async () => {
  await render(<StepsTab recipe={recipe({ steps: [{ position: 0, text: { fi: 'Sekoita.' }, timerMinutes: null }] })} />);
  expect(screen.getByText('Sekoita.')).toBeTruthy();
  expect(screen.getByText('FI')).toBeTruthy();
});

it('steps toggle done and show a timer button', async () => {
  await render(<StepsTab recipe={recipe({ steps: [{ position: 0, text: { en: 'Bake.' }, timerMinutes: 25 }] })} />);
  expect(screen.getByText('Start 25 min timer')).toBeTruthy();
  await fireEvent.press(screen.getByText('Bake.'));
  expect(screen.getByRole('checkbox', { checked: true })).toBeTruthy();
});
