import { render as rtlRender, screen, fireEvent, within } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { SCREEN_FOOTER_HOST } from '../ScreenFooter';
import { ProductDetail } from '../products/ProductDetail';
import { GroupsAdmin } from '../products/GroupsAdmin';
import * as api from '../../lib/api';
import { food } from '../../__fixtures__/recipe';
import { i18n } from '../../lib/i18n';

jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn().mockResolvedValue([]), apiSend: jest.fn() }));
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  return { Link: ({ children, href }: { children: React.ReactNode; href: string }) => <Text accessibilityHint={String(href)}>{children}</Text>, router: { replace: jest.fn() } };
});
const apiSend = api.apiSend as jest.Mock;
// Dialogs render into the app's portal host.
const render = (ui: React.ReactElement) => rtlRender(<>{ui}<PortalHost /><PortalHost name={SCREEN_FOOTER_HOST} /></>);
const confirmInDialog = async () => fireEvent.press(within(screen.getByTestId('confirm-delete')).getByRole('button', { name: 'Delete' }));
const { ApiError } = jest.requireActual('../../lib/api');
const ID = '6f1c2c2e-6c53-4c38-9a8c-0f4f3d3c1a11';
const groups = [{ id: '11111111-1111-4111-8111-111111111111', name: { en: 'Nuts' }, fineliClass: null, foodCount: 4 }];

beforeEach(async () => { apiSend.mockReset(); await i18n.changeLanguage('en'); });

it('deleting a used product shows where it is used', async () => {
  apiSend.mockRejectedValue(new ApiError(409, { error: 'food_in_use', recipes: [{ slug: 'nut-cake', title: { en: 'Nut cake' } }] }));
  await render(<ProductDetail food={food({ id: ID, source: 'custom', name: { en: 'Almond butter' } })} groups={groups} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
  expect(apiSend).not.toHaveBeenCalled();
  await confirmInDialog();
  expect(apiSend).toHaveBeenCalledWith('DELETE', `/api/admin/foods/${ID}`, undefined, expect.anything());
  expect(screen.queryByTestId('confirm-delete')).toBeNull();
  expect(await screen.findByText('Used in:')).toBeTruthy();
  expect(screen.getByText('Nut cake').props.accessibilityHint).toBe('/recipes/nut-cake');
});

it('saving a custom product shows a Saved badge', async () => {
  const custom = food({ id: ID, source: 'custom', name: { en: 'Almond butter' } });
  apiSend.mockResolvedValue(custom);
  await render(<ProductDetail food={custom} groups={groups} />);
  expect(screen.queryByTestId('saved-badge')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(apiSend).toHaveBeenCalledWith('PUT', `/api/admin/foods/${ID}`, expect.anything(), expect.anything());
  expect(await screen.findByTestId('saved-badge')).toBeTruthy();
  expect(screen.getByText('Saved')).toBeTruthy();
});

it('Fineli product shows conversion editor but not nutrient inputs', async () => {
  await render(<ProductDetail food={food({ id: ID, source: 'fineli' })} groups={groups} />);
  expect(screen.getByText("Nutrition values come from Fineli and can't be edited.")).toBeTruthy();
  expect(screen.queryByLabelText('Energy (per 100 g)')).toBeNull();
  expect(screen.getByLabelText('Grams per dl')).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: 'Nuts' })).toBeTruthy();
});

it('saves portions with decimal comma grams', async () => {
  apiSend.mockImplementation(async (_m: string, _p: string, body: unknown) => ({ ...food({ id: ID }), conversion: body }));
  await render(<ProductDetail food={food({ id: ID, source: 'fineli' })} groups={groups} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Add portion' }));
  await fireEvent.changeText(screen.getByLabelText('Portion name'), 'slice');
  await fireEvent.changeText(screen.getByLabelText('Grams'), '52,5');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(apiSend).toHaveBeenCalledWith('PATCH', `/api/admin/foods/${ID}/conversion`,
    { gramsPerDl: null, portions: [{ key: 'slice', label: { en: 'slice' }, grams: 52.5 }] }, expect.anything());
});

it('Fineli group changes are saved', async () => {
  apiSend.mockResolvedValue(food({ id: ID, groupIds: [groups[0]!.id] }));
  await render(<ProductDetail food={food({ id: ID, source: 'fineli' })} groups={groups} />);
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Nuts' }));
  expect(apiSend).toHaveBeenCalledWith('PUT', `/api/admin/foods/${ID}/groups`, { groupIds: [groups[0]!.id] }, expect.anything());
});

it('deleting a group warns how many foods it is removed from', async () => {
  apiSend.mockResolvedValue(null);
  const onChanged = jest.fn();
  await render(<GroupsAdmin groups={groups} onChanged={onChanged} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Delete Nuts' }));
  expect(within(screen.getByTestId('confirm-delete')).getByText('This removes the group from 4 foods. Delete?')).toBeTruthy();
  expect(apiSend).not.toHaveBeenCalled();
  await confirmInDialog();
  expect(apiSend).toHaveBeenCalledWith('DELETE', `/api/admin/groups/${groups[0]!.id}`, undefined, expect.anything());
  expect(onChanged).toHaveBeenCalled();
});

it('creates a group with both languages', async () => {
  apiSend.mockResolvedValue({ id: 'x' });
  await render(<GroupsAdmin groups={groups} onChanged={jest.fn()} />);
  await fireEvent.changeText(screen.getByLabelText('Name (EN)'), 'Dairy');
  await fireEvent.changeText(screen.getByLabelText('Name (FI)'), 'Maitotuotteet');
  await fireEvent.press(screen.getByRole('button', { name: 'New group' }));
  expect(apiSend).toHaveBeenCalledWith('POST', '/api/admin/groups', { name: { en: 'Dairy', fi: 'Maitotuotteet' } }, expect.anything());
});
