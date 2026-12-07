import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { FoodAutocomplete } from '../FoodAutocomplete';
import * as api from '../../lib/api';
import { i18n } from '../../lib/i18n';

jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn() }));
const apiGet = api.apiGet as jest.Mock;

const food = (over: Record<string, unknown>) => ({
  id: crypto.randomUUID(), source: 'fineli', name: { en: 'Blueberry', fi: 'Mustikka' }, brand: null,
  per100g: { kcal: 1, protein: 1, carbs: 1, sugar: 1, fat: 1, satFat: 1, fibre: 1, salt: 1 },
  conversion: { gramsPerDl: null, portions: [] }, groupIds: [], retired: false, matchKind: 'prefix', score: 1, ...over,
});

beforeEach(async () => { jest.useFakeTimers(); apiGet.mockReset(); await i18n.changeLanguage('en'); });
afterEach(() => { jest.useRealTimers(); });

const type = async (text: string) => { await fireEvent.changeText(screen.getByPlaceholderText('Search ingredients'), text); };
const flush = async (ms = 250) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

it('does not search before 2 characters and debounces', async () => {
  apiGet.mockResolvedValue([]);
  await render(<FoodAutocomplete onSelect={jest.fn()} />);
  await type('m');
  await flush(500);
  expect(apiGet).not.toHaveBeenCalled();
  await type('mu');
  await flush(100);
  await type('mus');
  await flush(250);
  expect(apiGet).toHaveBeenCalledTimes(1);
  expect(apiGet.mock.calls[0][0]).toBe('/api/foods/search?q=mus');
});

it('shows source badges and selects a result', async () => {
  const onSelect = jest.fn();
  apiGet.mockResolvedValue([food({ source: 'fineli' }), food({ source: 'custom', name: { en: 'Blueberry syrup' } })]);
  await render(<FoodAutocomplete onSelect={onSelect} />);
  await type('blue');
  await flush();
  expect(screen.getByText('Fineli')).toBeTruthy();
  expect(screen.getByText('My product')).toBeTruthy();
  await fireEvent.press(screen.getByText('Blueberry syrup'));
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: { en: 'Blueberry syrup' } }));
});

it('offers Add as new product when nothing matches', async () => {
  const onCreateNew = jest.fn();
  apiGet.mockResolvedValue([]);
  await render(<FoodAutocomplete onSelect={jest.fn()} onCreateNew={onCreateNew} />);
  await type('syrup x');
  await flush();
  await fireEvent.press(screen.getByText('Add “syrup x” as new product'));
  expect(onCreateNew).toHaveBeenCalledWith('syrup x');
});

it('shows fallback marker when the English name is missing', async () => {
  apiGet.mockResolvedValue([food({ name: { fi: 'Raejuusto' } })]);
  await render(<FoodAutocomplete onSelect={jest.fn()} />);
  await type('rae');
  await flush();
  expect(screen.getByText('Raejuusto')).toBeTruthy();
  expect(screen.getByText('FI')).toBeTruthy();
});

it('lists matching groups first when given', async () => {
  const onSelectGroup = jest.fn();
  apiGet.mockResolvedValue([food({ name: { en: 'Egg, boiled' } })]);
  await render(<FoodAutocomplete onSelect={jest.fn()} onSelectGroup={onSelectGroup}
    groups={[{ id: 'g1', name: { en: 'Chicken eggs' }, fineliClass: 'EGG', foodCount: 3 }]} />);
  await type('eg');
  await flush();
  await fireEvent.press(screen.getByText('Chicken eggs'));
  expect(onSelectGroup).toHaveBeenCalledWith(expect.objectContaining({ id: 'g1' }));
});

it('still offers Add as new product when only fuzzy matches come back', async () => {
  const onCreateNew = jest.fn();
  apiGet.mockResolvedValue([food({ name: { en: 'Golden syrup' }, matchKind: 'fuzzy' })]);
  await render(<FoodAutocomplete onSelect={jest.fn()} onCreateNew={onCreateNew} />);
  await type('sugar-free syrup');
  await flush();
  expect(screen.getByText('Golden syrup')).toBeTruthy();
  await fireEvent.press(screen.getByText('Add “sugar-free syrup” as new product'));
  expect(onCreateNew).toHaveBeenCalledWith('sugar-free syrup');
});
