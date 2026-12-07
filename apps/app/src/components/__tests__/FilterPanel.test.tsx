import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { FilterPanel } from '../FilterPanel';
import * as api from '../../lib/api';
import { i18n } from '../../lib/i18n';

jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn().mockResolvedValue([]) }));
const groups = [{ id: '6f1c2c2e-6c53-4c38-9a8c-0f4f3d3c1a11', name: { en: 'Chicken eggs', fi: 'Kananmunat' }, fineliClass: 'EGG', foodCount: 9 }];
beforeEach(async () => { jest.useFakeTimers(); (api.apiGet as jest.Mock).mockClear(); await i18n.changeLanguage('en'); });
afterEach(() => jest.useRealTimers());

it('accepts decimal comma in nutrient inputs', async () => {
  const onChange = jest.fn();
  await render(<FilterPanel value={{}} onChange={onChange} groups={groups} />);
  await fireEvent.changeText(screen.getByLabelText('Carbs / serving (g) max'), '12,5');
  expect(onChange).toHaveBeenLastCalledWith({ carbsMax: 12.5 });
});
it('clearing a nutrient input removes the filter', async () => {
  const onChange = jest.fn();
  await render(<FilterPanel value={{ kcalMax: 300 }} onChange={onChange} groups={groups} />);
  await fireEvent.changeText(screen.getByLabelText('kcal / serving max'), '');
  expect(onChange).toHaveBeenLastCalledWith({});
});
it('adding an excluded group creates a chip and updates the filter', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(<FilterPanel value={{}} onChange={onChange} groups={groups} />);
  await fireEvent.changeText(screen.getByLabelText('Exclude'), 'eg');
  await fireEvent.press(screen.getByText('Chicken eggs'));
  expect(onChange).toHaveBeenLastCalledWith({ excludeGroups: [groups[0]!.id] });
  await rerender(<FilterPanel value={{ excludeGroups: [groups[0]!.id] }} onChange={onChange} groups={groups} />);
  expect(screen.getByLabelText('Remove Chicken eggs')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Remove Chicken eggs'));
  expect(onChange).toHaveBeenLastCalledWith({});
  await act(async () => { jest.runOnlyPendingTimers(); });
});
it('No cooking toggles noCooking', async () => {
  const onChange = jest.fn();
  await render(<FilterPanel value={{}} onChange={onChange} groups={groups} />);
  await fireEvent.press(screen.getByText('No cooking'));
  expect(onChange).toHaveBeenLastCalledWith({ noCooking: true });
});
it('equipment checkboxes toggle items', async () => {
  const onChange = jest.fn();
  await render(<FilterPanel value={{ equipment: ['oven'] }} onChange={onChange} groups={groups} />);
  await fireEvent.press(screen.getByText('Oven'));
  expect(onChange).toHaveBeenLastCalledWith({});
  await fireEvent.press(screen.getByText('Microwave'));
  expect(onChange).toHaveBeenLastCalledWith({ equipment: ['oven', 'microwave'] });
});
