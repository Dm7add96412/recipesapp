import { render, screen } from '@testing-library/react-native';
import { RecipeCard } from '../RecipeCard';
import { i18n } from '../../lib/i18n';

jest.mock('expo-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => children }));

const summary = {
  id: 'r1', slug: 'oats', title: { en: 'Overnight oats' }, totalMinutes: 5, chillMinutes: 480, equipment: [],
  category: 'breakfast' as const, perServing: { kcal: 210, protein: 12, carbs: 30 }, incomplete: [], missingLangs: ['fi' as const],
};
beforeEach(async () => { await i18n.changeLanguage('en'); });

it('shows ≥ and incomplete marker for incomplete kcal', async () => {
  await render(<RecipeCard recipe={{ ...summary, incomplete: ['kcal'] }} />);
  expect(screen.getByText(/≥\s*210 kcal/)).toBeTruthy();
  expect(screen.getByText(/incomplete/i)).toBeTruthy();
});
it('shows plain values, chill time and no-cooking when complete', async () => {
  await render(<RecipeCard recipe={summary} />);
  expect(screen.getByText('210 kcal')).toBeTruthy();
  expect(screen.getByText('12 g protein')).toBeTruthy();
  expect(screen.getByText(/chill 8 h/)).toBeTruthy();
  expect(screen.getByText('No cooking')).toBeTruthy();
  expect(screen.queryByText(/incomplete/i)).toBeNull();
});
it('shows a language badge when the title falls back', async () => {
  await i18n.changeLanguage('fi');
  await render(<RecipeCard recipe={summary} />);
  expect(screen.getByText('EN')).toBeTruthy();
});
