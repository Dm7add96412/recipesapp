import { render as rtlRender, screen, fireEvent } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { SCREEN_FOOTER_HOST } from '../ScreenFooter';
// The form's buttons go to the screen footer, which the app layout hosts.
const withFooter = (ui: React.ReactElement) => <>{ui}<PortalHost name={SCREEN_FOOTER_HOST} /></>;
const render = async (ui: React.ReactElement) => {
  const r = await rtlRender(withFooter(ui));
  return { ...r, rerender: (u: React.ReactElement) => r.rerender(withFooter(u)) };
};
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

const fillWith = async (text: string) => {
  await open();
  await fireEvent.changeText(screen.getByLabelText('Paste the reply'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Fill form' }));
};

it('nutrients the reply leaves out or sends as null keep their typed values', async () => {
  await render(<ProductForm aiFill initial={{ per100g: { sugar: 4, salt: 0.2, fibre: 3 } as never }} onSubmit={jest.fn()} />);
  await fillWith('{"name":{"en":"Granola"},"per100g":{"kcal":450,"protein":10,"carbs":60,"fat":18,"fibre":null}}');
  expect(screen.getByLabelText('of which sugars (per 100 g)').props.value).toBe('4');
  expect(screen.getByLabelText('Salt (per 100 g)').props.value).toBe('0.2');
  expect(screen.getByLabelText('Fibre (per 100 g)').props.value).toBe('3');
  expect(screen.getByLabelText('Energy (per 100 g)').props.value).toBe('450');
});

it('a name in one language keeps the other typed language', async () => {
  await i18n.changeLanguage('fi');
  await render(<ProductForm aiFill initialName="Oma granola" onSubmit={jest.fn()} />);
  await fireEvent.press(screen.getByRole('button', { name: i18n.t('productAi.open') }));
  await fireEvent.changeText(screen.getByLabelText(i18n.t('productAi.paste')), '{"name":{"en":"Granola"},"per100g":{}}');
  await fireEvent.press(screen.getByRole('button', { name: i18n.t('productAi.fill') }));
  expect(screen.getByDisplayValue('Oma granola')).toBeTruthy();
  expect(screen.getByDisplayValue('Granola')).toBeTruthy();
});

it('gramsPerDl null and portions [] keep the typed conversions', async () => {
  await render(<ProductForm aiFill initial={{ gramsPerDl: 60, portions: [{ key: 'p1', label: { en: '1 bar' }, grams: 40 }] }} onSubmit={jest.fn()} />);
  await fillWith('{"name":{"en":"Bar"},"per100g":{"kcal":400},"gramsPerDl":null,"portions":[]}');
  expect(screen.getByLabelText('Grams per dl').props.value).toBe('60');
  expect(screen.getByDisplayValue('1 bar')).toBeTruthy();
  expect(screen.getByDisplayValue('40')).toBeTruthy();
});

it('tiny values are filled without exponent notation', async () => {
  await render(<ProductForm aiFill onSubmit={jest.fn()} />);
  await fillWith('{"name":{"en":"Water"},"per100g":{"salt":0.0000005}}');
  expect(screen.getByLabelText('Salt (per 100 g)').props.value).toBe('0.0000005');
});

it('pasting a new reply clears the "filled" message', async () => {
  await render(<ProductForm aiFill onSubmit={jest.fn()} />);
  await fillWith('{"name":{"en":"X"},"per100g":{}}');
  expect(screen.getByText('Form filled. Check the values, then save.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Paste the reply'), '{"name":{"en":"Y"}');
  expect(screen.queryByText('Form filled. Check the values, then save.')).toBeNull();
});

it('a failed copy says so', async () => {
  (Clipboard.setStringAsync as jest.Mock).mockRejectedValueOnce(new Error('denied'));
  await render(<ProductForm aiFill onSubmit={jest.fn()} />);
  await open();
  await fireEvent.press(screen.getByRole('button', { name: 'Copy prompt' }));
  expect(await screen.findByText(i18n.t('import.copyFailed'))).toBeTruthy();
  expect(screen.queryByText('Copied!')).toBeNull();
});

it('renders extra actions next to Save', async () => {
  const onDelete = jest.fn();
  const { Button } = jest.requireActual('@/components/ui/button');
  const { Text } = jest.requireActual('@/components/ui/text');
  await render(<ProductForm onSubmit={jest.fn()} actions={<Button variant="destructive" onPress={onDelete}><Text>Delete</Text></Button>} />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
  expect(onDelete).toHaveBeenCalled();
});
