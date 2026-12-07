import { render, screen, fireEvent } from '@testing-library/react-native';
import RecipeList from '../../app/index';
import { i18n } from '../../lib/i18n';

const mockSetFilter = jest.fn();
let mockFilter: Record<string, unknown> = {};
jest.mock('../../hooks/useRecipeFilters', () => ({ useRecipeFilters: () => [mockFilter, mockSetFilter] }));
jest.mock('../../hooks/useRecipes', () => ({ useRecipes: () => ({ isPending: false, isError: false, data: [] }) }));
jest.mock('../../hooks/useGroups', () => ({ useGroups: () => ({ data: [] }) }));
jest.mock('expo-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => children }));

beforeEach(async () => { mockSetFilter.mockReset(); mockFilter = {}; await i18n.changeLanguage('en'); });

it('shows a filter bar at the top with search; the panel opens from the Filters button', async () => {
  await render(<RecipeList />);
  expect(screen.getByLabelText('Search recipes')).toBeTruthy();
  expect(screen.queryByText('kcal / serving')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
  expect(screen.getByText('kcal / serving')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
  expect(screen.queryByText('kcal / serving')).toBeNull();
});

it('the bar shows the active filter count and a Clear button that keeps the search', async () => {
  mockFilter = { q: 'oat', kcalMax: 300, noCooking: true };
  await render(<RecipeList />);
  expect(screen.getByRole('button', { name: 'Filters (2)' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Clear' }));
  expect(mockSetFilter).toHaveBeenCalledWith({ q: 'oat' });
});

it('no Clear button when no filters are active', async () => {
  await render(<RecipeList />);
  expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
});

it('on desktop the filters are always visible, with no Filters toggle', async () => {
  const rn = require('react-native');
  const spy = jest.spyOn(rn, 'useWindowDimensions').mockReturnValue({ width: 1280, height: 800, scale: 1, fontScale: 1 });
  mockFilter = { kcalMax: 300 };
  await render(<RecipeList />);
  expect(screen.getByText('kcal / serving')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Filters/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy();
  spy.mockRestore();
});
