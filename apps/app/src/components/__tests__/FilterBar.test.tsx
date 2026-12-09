import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import type { RecipeFilter } from '@recipes/shared';
import { FilterBar } from '../filters/FilterBar';
import * as api from '../../lib/api';
import { i18n } from '../../lib/i18n';

jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn().mockResolvedValue([]) }));
const apiGet = api.apiGet as jest.Mock;

// The native popover only opens after measuring its trigger on screen, which never happens under Jest
// (the web app uses the Radix popover). Stand-in with the same open/close contract, trigger ref included.
jest.mock('@/components/ui/popover', () => {
  const React = require('react');
  const Ctx = React.createContext(null);
  return {
    Popover: ({ children, onOpenChange }: { children: React.ReactNode; onOpenChange?(o: boolean): void }) => {
      const [open, set] = React.useState(false);
      const setOpen = (o: boolean) => { set(o); onOpenChange?.(o); };
      return <Ctx.Provider value={{ open, setOpen }}>{children}</Ctx.Provider>;
    },
    PopoverTrigger: ({ children, ref }: { children: React.ReactElement; ref?: React.Ref<unknown> }) => {
      const { open, setOpen } = React.useContext(Ctx);
      React.useImperativeHandle(ref, () => ({ open: () => setOpen(true), close: () => setOpen(false) }));
      return React.cloneElement(children, { onPress: () => setOpen(!open) });
    },
    PopoverContent: ({ children }: { children: React.ReactNode }) => (React.useContext(Ctx).open ? children : null),
  };
});

const groups = [{ id: '6f1c2c2e-6c53-4c38-9a8c-0f4f3d3c1a11', name: { en: 'Chicken eggs', fi: 'Kananmunat' }, fineliClass: 'EGG', foodCount: 9 }];
const blueberry = {
  id: '2b6f0a8e-1d2c-4e5f-8a9b-0c1d2e3f4a5b', source: 'fineli', name: { en: 'Blueberry', fi: 'Mustikka' }, brand: null,
  per100g: { kcal: 1, protein: 1, carbs: 1, sugar: 1, fat: 1, satFat: 1, fibre: 1, salt: 1 },
  conversion: { gramsPerDl: null, portions: [] }, groupIds: [], retired: false, matchKind: 'prefix', score: 1,
};

beforeEach(async () => { jest.useFakeTimers(); apiGet.mockReset(); apiGet.mockResolvedValue([]); await i18n.changeLanguage('en'); });
afterEach(() => jest.useRealTimers());

/** Renders the bar like the page does: it re-renders with each new filter value. */
async function renderBar(initial: RecipeFilter, wide = true) {
  const onChange = jest.fn();
  let value = initial;
  const ui = () => <><FilterBar value={value} onChange={(f) => { onChange(f); value = f; void view.rerender(ui()); }} groups={groups} wide={wide} /><PortalHost /></>;
  const view = await render(ui());
  return { onChange };
}
const button = (name: RegExp) => screen.getByRole('button', { name });

it('options are hidden until a filter button is pressed', async () => {
  await renderBar({});
  expect(screen.queryByLabelText('kcal / serving max')).toBeNull();
  await fireEvent.press(button(/Calories/));
  expect(screen.getByLabelText('kcal / serving max')).toBeTruthy();
});

it('filters from the URL show as active on their buttons', async () => {
  await renderBar({ noCooking: true, kcalMax: 300 });
  expect(button(/Equipment/)).toBeTruthy();
  expect(screen.getByText('1')).toBeTruthy();
  expect(button(/Calories ≤ 300/)).toBeTruthy();
});

it('typing a max value updates the filter and keeps the popover open', async () => {
  const { onChange } = await renderBar({});
  await fireEvent.press(button(/Calories/));
  await fireEvent.changeText(screen.getByLabelText('kcal / serving max'), '5');
  await fireEvent.changeText(screen.getByLabelText('kcal / serving max'), '50');
  expect(onChange).toHaveBeenLastCalledWith({ kcalMax: 50 });
  expect(screen.getByLabelText('kcal / serving max').props.value).toBe('50');
});

it('opening another filter closes the one that was open', async () => {
  await renderBar({});
  await fireEvent.press(button(/Calories/));
  expect(screen.getByLabelText('kcal / serving max')).toBeTruthy();
  await fireEvent.press(button(/Equipment/));
  expect(screen.queryByLabelText('kcal / serving max')).toBeNull();
  expect(screen.getByText('Oven')).toBeTruthy();
});

it('the ingredients filter shows include and exclude side by side, counted in one badge', async () => {
  await renderBar({ includeGroups: [groups[0]!.id], excludeFoods: [blueberry.id] });
  expect(button(/Ingredients/)).toBeTruthy();
  expect(screen.getByText('2')).toBeTruthy();
  await fireEvent.press(button(/Ingredients/));
  expect(screen.getByLabelText('Include')).toBeTruthy();
  expect(screen.getByLabelText('Exclude')).toBeTruthy();
});

it('picking an autocomplete suggestion adds it and keeps the panel open', async () => {
  apiGet.mockResolvedValue([blueberry]);
  const { onChange } = await renderBar({});
  await fireEvent.press(button(/Ingredients/));
  await fireEvent.changeText(screen.getByLabelText('Include'), 'blue');
  await act(async () => { jest.advanceTimersByTime(300); });
  await fireEvent.press(await screen.findByText('Blueberry'));
  expect(onChange).toHaveBeenLastCalledWith({ includeFoods: [blueberry.id] });
  expect(screen.getByLabelText('Include')).toBeTruthy();
  expect(screen.getByLabelText('Remove Blueberry')).toBeTruthy();
});

it('phone width opens a drawer with a Done button', async () => {
  await renderBar({}, false);
  await fireEvent.press(button(/Equipment/));
  expect(screen.getByText('Oven')).toBeTruthy();
  await fireEvent.press(button(/Done/));
  expect(screen.queryByText('Oven')).toBeNull();
});

it('Clear all resets everything but the search', async () => {
  const { onChange } = await renderBar({ q: 'cake', kcalMax: 300 });
  await fireEvent.press(button(/Clear all/));
  expect(onChange).toHaveBeenLastCalledWith({ q: 'cake' });
});
