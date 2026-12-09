import { render, screen, fireEvent } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import RecipeList from '../../app/index';
import { i18n } from '../../lib/i18n';

const mockSetFilter = jest.fn();
let mockFilter: Record<string, unknown> = {};
jest.mock('../../hooks/useRecipeFilters', () => ({ useRecipeFilters: () => [mockFilter, mockSetFilter] }));
jest.mock('../../hooks/useRecipes', () => ({ useRecipes: () => ({ isPending: false, isError: false, data: [] }) }));
jest.mock('../../hooks/useGroups', () => ({ useGroups: () => ({ data: [] }) }));
jest.mock('expo-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => children }));

beforeEach(async () => { mockSetFilter.mockReset(); mockFilter = {}; await i18n.changeLanguage('en'); });

it('shows search and a row of filter buttons; options stay hidden until a button is pressed', async () => {
  // The app layout hosts portals; the phone drawer renders into one.
  await render(<><RecipeList /><PortalHost /></>);
  expect(screen.getByLabelText('Search recipes')).toBeTruthy();
  for (const name of ['Calories', 'Carbs', 'Protein', 'Equipment', 'Chill time', 'Total time', 'Include', 'Exclude']) {
    expect(screen.getByRole('button', { name: new RegExp(name) })).toBeTruthy();
  }
  expect(screen.queryByText('kcal / serving')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: /Calories/ }));
  expect(screen.getByText('kcal / serving')).toBeTruthy();
});

it('active filters show on their buttons, and Clear all keeps the search', async () => {
  mockFilter = { q: 'oat', kcalMax: 300, noCooking: true };
  await render(<RecipeList />);
  expect(screen.getByRole('button', { name: /Calories ≤ 300/ })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /Clear all/ }));
  expect(mockSetFilter).toHaveBeenCalledWith({ q: 'oat' });
});

it('no Clear all button when no filters are active', async () => {
  await render(<RecipeList />);
  expect(screen.queryByRole('button', { name: /Clear all/ })).toBeNull();
});
