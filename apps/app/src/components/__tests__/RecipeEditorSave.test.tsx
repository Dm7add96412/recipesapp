import { render as rtlRender, screen, fireEvent, within } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { RecipeEditor } from '../editor/RecipeEditor';
import { SCREEN_FOOTER_HOST } from '../ScreenFooter';
import * as api from '../../lib/api';
import { recipe, food } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn().mockResolvedValue([]), apiSend: jest.fn() }));
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (h: string) => mockReplace(h) } }));
const apiSend = api.apiSend as jest.Mock;
// Dialogs render into the app's portal host.
const render = (ui: React.ReactElement) => rtlRender(<>{ui}<PortalHost /><PortalHost name={SCREEN_FOOTER_HOST} /></>);

beforeEach(async () => { apiSend.mockReset(); mockReplace.mockReset(); await i18n.changeLanguage('en'); });

const valid = () => recipe({ ingredients: [{ position: 0, food: food({ id: '6f1c2c2e-6c53-4c38-9a8c-0f4f3d3c1a11' }), amount: 200, unit: 'g', portionKey: null, grams: 200, note: null }] });

it('a new recipe shows no errors or missing marks until Save is pressed', async () => {
  await render(<RecipeEditor />);
  expect(screen.queryByText('Title is required (English or Finnish)')).toBeNull();
  expect(screen.queryAllByText(/missing/)).toHaveLength(0);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByText('Title is required (English or Finnish)')).toBeTruthy();
  expect(screen.getByText('Add at least one ingredient')).toBeTruthy();
  expect(apiSend).not.toHaveBeenCalled();
});

it('keeps Save and, after a Save press, the error list in the floating bar', async () => {
  await render(<RecipeEditor />);
  const bar = screen.getByTestId('floating-actions');
  expect(within(bar).getByRole('button', { name: 'Save' })).toBeTruthy();
  await fireEvent.press(within(bar).getByRole('button', { name: 'Save' }));
  expect(within(bar).getByText('Add at least one step')).toBeTruthy();
});

it('shows a Back button next to Save only when the page gives one', async () => {
  const onBack = jest.fn();
  const { rerender } = await render(<RecipeEditor />);
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  await rerender(<><RecipeEditor onBack={onBack} /><PortalHost /><PortalHost name={SCREEN_FOOTER_HOST} /></>);
  await fireEvent.press(within(screen.getByTestId('floating-actions')).getByRole('button', { name: 'Back' }));
  expect(onBack).toHaveBeenCalled();
});

it('onSaved replaces opening the recipe page', async () => {
  const onSaved = jest.fn();
  apiSend.mockResolvedValue(valid());
  await render(<RecipeEditor initial={valid()} onSaved={onSaved} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ slug: valid().slug }));
  expect(mockReplace).not.toHaveBeenCalled();
});

it('shows Skip only when the page gives one', async () => {
  const onSkip = jest.fn();
  const { rerender } = await render(<RecipeEditor />);
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  await rerender(<><RecipeEditor onSkip={onSkip} /><PortalHost /><PortalHost name={SCREEN_FOOTER_HOST} /></>);
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
  expect(onSkip).toHaveBeenCalled();
});

it('marks the other language missing once one language of a text is filled in', async () => {
  await render(<RecipeEditor />);
  await fireEvent.changeText(screen.getByLabelText('Title (EN)'), 'Pancakes');
  expect(screen.getAllByText(/missing/)).toHaveLength(1);
});

it('saving an existing recipe PUTs it and opens the recipe page', async () => {
  const r = valid();
  apiSend.mockResolvedValue({ ...r, slug: 'cheese-thing' });
  await render(<RecipeEditor initial={r} recipeId="11111111-1111-4111-8111-111111111111" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(apiSend).toHaveBeenCalledWith('PUT', '/api/admin/recipes/11111111-1111-4111-8111-111111111111',
    expect.objectContaining({ title: r.title, servings: 2 }), expect.anything());
  expect(mockReplace).toHaveBeenCalledWith('/recipes/cheese-thing');
});

it('delete asks for confirmation first', async () => {
  apiSend.mockResolvedValue(null);
  await render(<RecipeEditor initial={valid()} recipeId="11111111-1111-4111-8111-111111111111" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
  expect(apiSend).not.toHaveBeenCalled();
  await fireEvent.press(within(screen.getByTestId('confirm-delete')).getByRole('button', { name: 'Delete' }));
  expect(apiSend).toHaveBeenCalledWith('DELETE', '/api/admin/recipes/11111111-1111-4111-8111-111111111111', undefined, expect.anything());
  expect(mockReplace).toHaveBeenCalledWith('/admin');
});
