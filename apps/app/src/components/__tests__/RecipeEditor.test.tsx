import { useState } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { SCREEN_FOOTER_HOST } from '../ScreenFooter';
import { IngredientRowEditor } from '../editor/IngredientRowEditor';
import { ProductForm } from '../products/ProductForm';
import type { DraftLine } from '../../hooks/useRecipeDraft';
import * as api from '../../lib/api';
import { food } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn(), apiSend: jest.fn() }));
const apiGet = api.apiGet as jest.Mock;
const apiSend = api.apiSend as jest.Mock;

beforeEach(async () => { jest.useFakeTimers(); apiGet.mockReset(); apiSend.mockReset(); await i18n.changeLanguage('en'); });
afterEach(() => jest.useRealTimers());

function Harness({ initial, onLine }: { initial: DraftLine; onLine?: (l: DraftLine) => void }) {
  const [line, setLine] = useState(initial);
  // The app layout hosts portals; the new-product dialog renders into one.
  return <><IngredientRowEditor index={0} count={1} line={line} onChange={(p) => { const l = { ...line, ...p }; setLine(l); onLine?.(l); }}
    onRemove={jest.fn()} onMove={jest.fn()} /><PortalHost /></>;
}

it('unit select only offers convertible units', async () => {
  await render(<Harness initial={{ food: food(), amountText: '1', unit: 'dl', needsAttention: false }} />);
  expect(screen.getByRole('checkbox', { name: 'ml' })).toBeTruthy();
  expect(screen.queryByRole('checkbox', { name: 'g' })).toBeNull();
  expect(screen.getByText('weight unknown')).toBeTruthy();
});

it('with a density the unit select offers grams and the weight is known', async () => {
  await render(<Harness initial={{ food: food({ conversion: { gramsPerDl: 60, portions: [] } }), amountText: '1', unit: 'dl', needsAttention: false }} />);
  expect(screen.getByRole('checkbox', { name: 'g' })).toBeTruthy();
  expect(screen.queryByText('weight unknown')).toBeNull();
});

it('needs-attention line shows original text and candidate chips', async () => {
  const onLine = jest.fn();
  const egg = food({ name: { en: 'Egg, boiled' } });
  await render(<Harness onLine={onLine} initial={{ food: null, amountText: '2', unit: null, needsAttention: true, originalText: '2 kpl egg', candidates: [egg] }} />);
  expect(screen.getByText('Needs attention: 2 kpl egg')).toBeTruthy();
  await fireEvent.press(screen.getByText('Egg, boiled'));
  expect(onLine).toHaveBeenLastCalledWith(expect.objectContaining({ food: egg, needsAttention: false }));
});

it('a needs-attention line gets a light red card; a normal line does not', async () => {
  const { rerender } = await render(<Harness initial={{ food: null, amountText: '2', unit: null, needsAttention: true, originalText: '2 kpl egg' }} />);
  expect(screen.getByTestId('ingredient-row').props.className).toMatch(/\bbg-destructive\/10\b/);
  await rerender(<Harness key="ok" initial={{ food: food(), amountText: '1', unit: 'dl', needsAttention: false }} />);
  expect(screen.getByTestId('ingredient-row').props.className).not.toMatch(/bg-destructive/);
});

it('an imported line with a product but no amount gets the red card, until an amount is typed', async () => {
  await render(<Harness initial={{ food: food(), amountText: '', unit: null, needsAttention: false, originalText: 'mustapippuri' }} />);
  expect(screen.getByText('Needs attention: amount missing')).toBeTruthy();
  expect(screen.getByTestId('ingredient-row').props.className).toMatch(/\bbg-destructive\/10\b/);
  expect(screen.queryByText(/as new product/)).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Amount'), '1');
  expect(screen.queryByText('Needs attention: amount missing')).toBeNull();
  expect(screen.getByTestId('ingredient-row').props.className).not.toMatch(/bg-destructive/);
});

it('an imported line with a product and amount but no unit gets a small note, not the red card', async () => {
  await render(<Harness initial={{ food: food(), amountText: '1', unit: null, needsAttention: false, originalText: '1 ripaus suola' }} />);
  expect(screen.getByText('choose a unit')).toBeTruthy();
  expect(screen.getByTestId('ingredient-row').props.className).not.toMatch(/bg-destructive/);
});

it('a hand-entered line with no amount yet is not flagged', async () => {
  await render(<Harness initial={{ food: food(), amountText: '', unit: null, needsAttention: false }} />);
  expect(screen.queryByText(/amount missing/)).toBeNull();
});

it('creating a new product from the autocomplete fills the line', async () => {
  const onLine = jest.fn();
  apiGet.mockResolvedValue([]);
  const created = food({ source: 'custom', name: { en: 'Syrup x' } });
  apiSend.mockResolvedValue(created);
  await render(<Harness onLine={onLine} initial={{ food: null, amountText: '', unit: null, needsAttention: false }} />);
  await fireEvent.changeText(screen.getByPlaceholderText('Search ingredients'), 'Syrup x');
  await act(async () => { jest.advanceTimersByTime(300); });
  await fireEvent.press(screen.getByText('Add “Syrup x” as new product'));
  for (const [label, v] of [['Energy', '20'], ['Protein', '0'], ['Carbohydrates', '5'], ['Fat', '0']] as const) {
    await fireEvent.changeText(screen.getByLabelText(`${label} (per 100 g)`), v);
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(apiSend).toHaveBeenCalledWith('POST', '/api/admin/foods', expect.objectContaining({
    name: { en: 'Syrup x' }, per100g: expect.objectContaining({ kcal: 20, carbs: 5, fibre: null }),
  }), expect.anything());
  expect(onLine).toHaveBeenLastCalledWith(expect.objectContaining({ food: created }));
  expect(screen.getByText('Syrup x')).toBeTruthy();
});

it('missing nutrients block product creation, missing optional ones do not', async () => {
  const onSubmit = jest.fn().mockResolvedValue(undefined);
  await render(<><ProductForm initialName="Protein powder" onSubmit={onSubmit} /><PortalHost name={SCREEN_FOOTER_HOST} /></>);
  for (const [label, v] of [['Protein', '80'], ['Carbohydrates', '5'], ['Fat', '2,5']] as const) {
    await fireEvent.changeText(screen.getByLabelText(`${label} (per 100 g)`), v);
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByText('Energy is required')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Energy (per 100 g)'), '370');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
    per100g: { kcal: 370, protein: 80, carbs: 5, fat: 2.5, sugar: null, satFat: null, fibre: null, salt: null },
  }));
});

it('a flagged import line can be created as a new product right from the attention box', async () => {
  const onLine = jest.fn();
  const created = food({ source: 'custom', name: { en: 'sugar-free syrup' } });
  apiSend.mockResolvedValue(created);
  await render(<Harness onLine={onLine} initial={{ food: null, amountText: '2', unit: 'tbsp', needsAttention: true,
    originalText: '2 tbsp sugar-free syrup', importedName: 'sugar-free syrup', candidates: [] }} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Add “sugar-free syrup” as new product' }));
  expect(screen.getByDisplayValue('sugar-free syrup')).toBeTruthy();
  for (const [label, v] of [['Energy', '5'], ['Protein', '0'], ['Carbohydrates', '1'], ['Fat', '0']] as const) {
    await fireEvent.changeText(screen.getByLabelText(`${label} (per 100 g)`), v);
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(onLine).toHaveBeenLastCalledWith(expect.objectContaining({ food: created, needsAttention: false }));
});
