import { render as rtlRender, screen, fireEvent } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { SCREEN_FOOTER_HOST } from '../ScreenFooter';
// The draft editor's buttons go to the screen footer, which the app layout hosts.
const render = (ui: React.ReactElement) => rtlRender(<>{ui}<PortalHost name={SCREEN_FOOTER_HOST} /></>);
import * as Clipboard from 'expo-clipboard';
import { ImportFlow } from '../editor/ImportFlow';
import * as api from '../../lib/api';
import { food } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn().mockResolvedValue([]), apiSend: jest.fn() }));
const apiSend = api.apiSend as jest.Mock;

beforeEach(async () => { apiSend.mockReset(); await i18n.changeLanguage('en'); });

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
