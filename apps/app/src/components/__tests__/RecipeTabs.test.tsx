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
