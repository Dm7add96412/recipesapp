import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ConfirmDelete } from '../ConfirmDelete';
import { i18n } from '../../lib/i18n';

beforeEach(async () => { await i18n.changeLanguage('en'); });

it('asks before deleting: Cancel does nothing, Delete confirms once', async () => {
  const onConfirm = jest.fn();
  await render(<>
    <ConfirmDelete title="Delete Almond butter?" description="This cannot be undone." onConfirm={onConfirm}
      trigger={<Button variant="destructive"><Text>Delete</Text></Button>} />
    <PortalHost />
  </>);
  expect(screen.queryByTestId('confirm-delete')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
  expect(within(screen.getByTestId('confirm-delete')).getByText('Delete Almond butter?')).toBeTruthy();
  await fireEvent.press(within(screen.getByTestId('confirm-delete')).getByRole('button', { name: 'Cancel' }));
  expect(onConfirm).not.toHaveBeenCalled();
  expect(screen.queryByTestId('confirm-delete')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
  await fireEvent.press(within(screen.getByTestId('confirm-delete')).getByRole('button', { name: 'Delete' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('confirm-delete')).toBeNull();
});
