import { render, screen, fireEvent } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { ProductForm } from '../products/ProductForm';
import { i18n } from '../../lib/i18n';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));

const REPLY = `Sure! \`\`\`json
{"name":{"en":"Protein pudding","fi":"Proteiinivanukas"},"brand":"Profeel",
 "per100g":{"kcal":72,"protein":10,"carbs":5.2,"sugar":4.1,"fat":1.2,"satFat":0.8,"fibre":null,"salt":0.15},
 "gramsPerDl":null,"portions":[{"label":{"en":"1 cup","fi":"1 purkki"},"grams":200}]}
\`\`\``;

beforeEach(async () => { await i18n.changeLanguage('en'); jest.clearAllMocks(); });

const open = async () => { await fireEvent.press(screen.getByRole('button', { name: 'Fill from AI' })); };

it('only the new-product form offers Fill from AI', async () => {
  const { rerender } = await render(<ProductForm onSubmit={jest.fn()} />);
  expect(screen.queryByRole('button', { name: 'Fill from AI' })).toBeNull();
  await rerender(<ProductForm aiFill onSubmit={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Fill from AI' })).toBeTruthy();
});

it('copies the product prompt', async () => {
  await render(<ProductForm aiFill onSubmit={jest.fn()} />);
  await open();
  await fireEvent.press(screen.getByRole('button', { name: 'Copy prompt' }));
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringContaining('per 100 g'));
  expect(screen.getByText('Copied!')).toBeTruthy();
});

it('a pasted reply fills the form, which then saves as usual', async () => {
  const onSubmit = jest.fn().mockResolvedValue(undefined);
  await render(<ProductForm aiFill onSubmit={onSubmit} />);
  await open();
  await fireEvent.changeText(screen.getByLabelText('Paste the reply'), REPLY);
  await fireEvent.press(screen.getByRole('button', { name: 'Fill form' }));
  expect(screen.getByText('Form filled. Check the values, then save.')).toBeTruthy();
  expect(screen.getByDisplayValue('Profeel')).toBeTruthy();
  expect(screen.getByDisplayValue('Proteiinivanukas')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
    name: { en: 'Protein pudding', fi: 'Proteiinivanukas' },
    brand: 'Profeel',
    per100g: { kcal: 72, protein: 10, carbs: 5.2, sugar: 4.1, fat: 1.2, satFat: 0.8, fibre: null, salt: 0.15 },
    gramsPerDl: null,
    portions: [expect.objectContaining({ label: { en: '1 cup', fi: '1 purkki' }, grams: 200 })],
  }));
});

it('a broken reply shows errors and leaves what was typed', async () => {
  await render(<ProductForm aiFill initialName="My granola" onSubmit={jest.fn()} />);
  await open();
  await fireEvent.changeText(screen.getByLabelText('Paste the reply'), 'sorry, cannot read the photo');
  await fireEvent.press(screen.getByRole('button', { name: 'Fill form' }));
  expect(screen.getByText('No JSON found in the text.')).toBeTruthy();
  expect(screen.getByDisplayValue('My granola')).toBeTruthy();
});

it('fields the reply leaves out keep their typed values', async () => {
  await render(<ProductForm aiFill initial={{ brand: 'Own brand', gramsPerDl: 60 }} onSubmit={jest.fn()} />);
  await open();
  await fireEvent.changeText(screen.getByLabelText('Paste the reply'),
    '{"name":{"en":"Granola"},"per100g":{"kcal":450,"protein":10,"carbs":60,"fat":18}}');
  await fireEvent.press(screen.getByRole('button', { name: 'Fill form' }));
  expect(screen.getByDisplayValue('Own brand')).toBeTruthy();
  expect(screen.getByLabelText('Grams per dl').props.value).toBe('60');
  expect(screen.getByDisplayValue('450')).toBeTruthy();
});
