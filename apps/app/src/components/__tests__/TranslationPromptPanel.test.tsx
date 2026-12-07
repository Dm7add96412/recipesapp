import { Text } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { TranslationPromptPanel } from '../editor/TranslationPromptPanel';
import { useRecipeDraft } from '../../hooks/useRecipeDraft';
import { recipe } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));

function Harness() {
  const d = useRecipeDraft(recipe({ title: { en: 'Pancakes' }, steps: [{ position: 0, text: { en: 'Mix.' }, timerMinutes: null }] }));
  return (<>
    <TranslationPromptPanel d={d} />
    <Text testID="title">{JSON.stringify(d.draft.title)}</Text>
    <Text testID="step">{JSON.stringify(d.draft.steps[0]!.text)}</Text>
  </>);
}
const answer = (steps: number) => JSON.stringify({
  title: { en: 'X', fi: 'Lätyt' },
  steps: Array.from({ length: steps }, () => ({ en: 'Y', fi: 'Sekoita.' })),
  ingredientNotes: [null],
});

beforeEach(async () => { await i18n.changeLanguage('en'); });

it('copies a translation prompt built from the current draft', async () => {
  await render(<Harness />);
  await fireEvent.press(screen.getByRole('button', { name: 'Copy translation prompt' }));
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringContaining('"Pancakes"'));
});

it('translation fills only empty languages by default', async () => {
  await render(<Harness />);
  await fireEvent.changeText(screen.getByLabelText('Paste the answer here'), answer(1));
  await fireEvent.press(screen.getByRole('button', { name: 'Apply' }));
  expect(JSON.parse(screen.getByTestId('title').props.children)).toEqual({ en: 'Pancakes', fi: 'Lätyt' });
  expect(JSON.parse(screen.getByTestId('step').props.children)).toEqual({ en: 'Mix.', fi: 'Sekoita.' });
  expect(screen.getByText('Translations applied')).toBeTruthy();
});

it('overwrite replaces existing text when checked', async () => {
  await render(<Harness />);
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Overwrite existing text' }));
  await fireEvent.changeText(screen.getByLabelText('Paste the answer here'), answer(1));
  await fireEvent.press(screen.getByRole('button', { name: 'Apply' }));
  expect(JSON.parse(screen.getByTestId('title').props.children)).toEqual({ en: 'X', fi: 'Lätyt' });
});

it('translation with wrong step count is rejected with a message', async () => {
  await render(<Harness />);
  await fireEvent.changeText(screen.getByLabelText('Paste the answer here'), answer(3));
  await fireEvent.press(screen.getByRole('button', { name: 'Apply' }));
  expect(screen.getByText('steps: expected 1, got 3')).toBeTruthy();
  expect(JSON.parse(screen.getByTestId('title').props.children)).toEqual({ en: 'Pancakes' });
});
