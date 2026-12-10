import { render as rtlRender, screen, fireEvent, within } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { SCREEN_FOOTER_HOST } from '../ScreenFooter';
import { ImportFlow } from '../editor/ImportFlow';
import * as api from '../../lib/api';
import { food, recipe } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

// The draft editor's buttons go to the screen footer, which the app layout hosts.
const render = (ui: React.ReactElement) => rtlRender(<>{ui}<PortalHost name={SCREEN_FOOTER_HOST} /></>);

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn().mockResolvedValue([]), apiSend: jest.fn() }));
const apiSend = api.apiSend as jest.Mock;

beforeEach(async () => { apiSend.mockReset(); (router.replace as jest.Mock).mockReset(); await i18n.changeLanguage('en'); });

const pasted = JSON.stringify({
  title: { en: 'Cottage bowl', fi: 'Raejuustokulho' }, servings: 1, category: 'sweet',
  ingredients: [{ name: 'raejuusto', amount: 200, unit: 'g' }, { name: 'suolaa', amount: 1, unit: 'ripaus' }],
  steps: [{ text: { en: 'Mix.', fi: 'Sekoita.' } }],
});

it('copies the import prompt', async () => {
  await render(<ImportFlow />);
  await fireEvent.press(screen.getByRole('button', { name: 'Copy prompt' }));
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringContaining('Turn the recipe text'));
  expect(await screen.findByText('Copied!')).toBeTruthy();
});

it('creates a draft with matched and flagged ingredients (Review Focus 5)', async () => {
  const cottage = food({ name: { en: 'Cottage cheese', fi: 'Raejuusto' } });
  apiSend.mockResolvedValue({ matches: [
    { name: 'raejuusto', best: cottage, confident: true, alternatives: [] },
    { name: 'suolaa', best: null, confident: false, alternatives: [] },
  ] });
  await render(<ImportFlow />);
  await fireEvent.changeText(screen.getByLabelText('2. Paste the answer'), pasted);
  await fireEvent.press(screen.getByRole('button', { name: 'Create draft' }));
  expect(apiSend).toHaveBeenCalledWith('POST', '/api/admin/import/match', { names: ['raejuusto', 'suolaa'] }, expect.anything());
  expect(await screen.findByText('Cottage cheese')).toBeTruthy();
  expect(screen.getByText('Needs attention: 1 ripaus suolaa')).toBeTruthy();
  expect(screen.getByPlaceholderText('Search ingredients')).toBeTruthy();
  expect(screen.getByDisplayValue('Cottage bowl')).toBeTruthy();
});

it('Back on the draft returns to the paste step with the pasted text kept', async () => {
  apiSend.mockResolvedValue({ matches: [
    { name: 'raejuusto', best: null, confident: false, alternatives: [] },
    { name: 'suolaa', best: null, confident: false, alternatives: [] },
  ] });
  await render(<ImportFlow />);
  await fireEvent.changeText(screen.getByLabelText('2. Paste the answer'), pasted);
  await fireEvent.press(screen.getByRole('button', { name: 'Create draft' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Back' }));
  expect(screen.getByLabelText('2. Paste the answer').props.value).toBe(pasted);
});

it('shows validation errors and keeps the pasted text', async () => {
  await render(<ImportFlow />);
  await fireEvent.changeText(screen.getByLabelText('2. Paste the answer'), '{}');
  await fireEvent.press(screen.getByRole('button', { name: 'Create draft' }));
  expect(screen.getByText("The answer doesn't fit the recipe format:")).toBeTruthy();
  expect(screen.getByLabelText('2. Paste the answer').props.value).toBe('{}');
  expect(apiSend).not.toHaveBeenCalled();
});

// A recipe the editor can save as it is: matched ingredient, category, total time and a step.
const saveable = (title: string) => ({
  title: { en: title, fi: title }, servings: 1, totalMinutes: 10, category: 'salty',
  ingredients: [{ name: 'raejuusto', amount: 200, unit: 'g' }], steps: [{ text: { en: 'Mix.', fi: 'Sekoita.' } }],
});
const cheese = food({ id: '6f1c2c2e-6c53-4c38-9a8c-0f4f3d3c1a11' });
const saves: string[] = [];
function mockApi({ failSave = false } = {}) {
  saves.length = 0;
  apiSend.mockImplementation(async (_method: string, path: string, body: { names?: string[]; title?: { en: string } }) => {
    if (path === '/api/admin/import/match') return { matches: body.names!.map((name) => ({ name, best: cheese, confident: true, alternatives: [] })) };
    if (path === '/api/admin/recipes') {
      if (failSave) throw new Error('network');
      saves.push(body.title!.en);
      return recipe({ slug: body.title!.en.toLowerCase(), title: body.title! });
    }
    throw new Error(`unexpected ${path}`);
  });
}
const createDrafts = async (text: string) => {
  await render(<ImportFlow />);
  await fireEvent.changeText(screen.getByLabelText('2. Paste the answer'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Create draft' }));
};
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

it('imports several recipes one after another', async () => {
  mockApi();
  await createDrafts(JSON.stringify([saveable('Pancakes'), saveable('Omelette')]));
  expect(await screen.findByRole('header', { name: 'Recipe 1 of 2' })).toBeTruthy();
  expect(screen.getAllByDisplayValue('Pancakes').length).toBeGreaterThan(0);
  expect(apiSend.mock.calls.filter((c) => c[1] === '/api/admin/import/match')).toHaveLength(2);
  await press('Save');
  expect(await screen.findByRole('header', { name: 'Recipe 2 of 2' })).toBeTruthy();
  expect(screen.getAllByDisplayValue('Omelette').length).toBeGreaterThan(0);
  expect(screen.getByText('Saved “Pancakes”')).toBeTruthy();
  await press('Save');
  expect(saves).toEqual(['Pancakes', 'Omelette']);
  expect(router.replace).toHaveBeenCalledWith('/admin');
});

it('Skip drops a draft without saving it', async () => {
  mockApi();
  await createDrafts(JSON.stringify([saveable('Pancakes'), saveable('Omelette')]));
  await press('Skip');
  expect(await screen.findByRole('header', { name: 'Recipe 2 of 2' })).toBeTruthy();
  expect(saves).toEqual([]);
});

it('a single recipe shows no counter or Skip, and opens the saved recipe', async () => {
  mockApi();
  await createDrafts(JSON.stringify(saveable('Pancakes')));
  await screen.findByRole('button', { name: 'Save' });
  expect(screen.queryByText(/Recipe 1 of/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  await press('Save');
  expect(router.replace).toHaveBeenCalledWith('/recipes/pancakes');
});

it('Back in the middle of the queue returns to the paste step with the text kept', async () => {
  mockApi();
  const text = JSON.stringify([saveable('Pancakes'), saveable('Omelette')]);
  await createDrafts(text);
  await press('Save');
  await screen.findByRole('header', { name: 'Recipe 2 of 2' });
  await press('Back');
  expect(screen.getByLabelText('2. Paste the answer').props.value).toBe(text);
  expect(saves).toEqual(['Pancakes']);
});

it('a failed save stays on the same recipe and shows the error', async () => {
  mockApi({ failSave: true });
  await createDrafts(JSON.stringify([saveable('Pancakes'), saveable('Omelette')]));
  await press('Save');
  expect(await screen.findByText('Something went wrong.')).toBeTruthy();
  expect(screen.getByRole('header', { name: 'Recipe 1 of 2' })).toBeTruthy();
});

it('names the broken recipe when one of several is invalid', async () => {
  await createDrafts(JSON.stringify([saveable('Pancakes'), { ...saveable('Omelette'), ingredients: [] }]));
  expect(screen.getByText(/^Recipe 2: ingredients/)).toBeTruthy();
  expect(apiSend).not.toHaveBeenCalled();
});

it('shows the counter and the Saved notice in the footer, where they stay in view', async () => {
  mockApi();
  await createDrafts(JSON.stringify([saveable('Pancakes'), saveable('Omelette')]));
  await press('Save');
  const bar = await screen.findByTestId('floating-actions');
  expect(within(bar).getByText('Recipe 2 of 2 · Saved “Pancakes”')).toBeTruthy();
});

it('Back and Create draft again continues with the recipes not saved yet', async () => {
  mockApi();
  await createDrafts(JSON.stringify([saveable('Pancakes'), saveable('Omelette')]));
  await press('Save');
  await screen.findByRole('header', { name: 'Recipe 2 of 2' });
  await press('Back');
  expect(screen.getByText('Already saved: 1 of 2. Create draft continues with the rest.')).toBeTruthy();
  await press('Create draft');
  expect((await screen.findAllByDisplayValue('Omelette')).length).toBeGreaterThan(0);
  await press('Save');
  expect(saves).toEqual(['Pancakes', 'Omelette']);
});
