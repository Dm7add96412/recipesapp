import { render, screen, fireEvent, act } from '@testing-library/react-native';
import RecipePage from '../../app/recipes/[slug]';
import { recipe } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  return { useLocalSearchParams: () => ({ slug: 'cheese-thing' }), Link: ({ children }: { children: React.ReactNode }) => <Text>{children}</Text> };
});
jest.mock('../../hooks/useRecipe', () => ({
  useRecipe: () => ({ isPending: false, data: require('../../__fixtures__/recipe').recipe({ steps: [{ position: 0, text: { en: 'Bake.' }, timerMinutes: 20 }] }) }),
}));

beforeEach(async () => { jest.useFakeTimers(); await i18n.changeLanguage('en'); });
afterEach(() => jest.useRealTimers());

it('a running step timer survives switching tabs', async () => {
  void recipe;
  await render(<RecipePage />);
  await fireEvent.press(screen.getByRole('tab', { name: 'Steps' }));
  await fireEvent.press(screen.getByText('Start 20 min timer'));
  await act(async () => { jest.advanceTimersByTime(5000); });
  expect(screen.getByText(/19:5\d left/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Ingredients' }));
  await fireEvent.press(screen.getByRole('tab', { name: 'Steps' }));
  expect(screen.getByText(/19:5\d left/)).toBeTruthy();
});
