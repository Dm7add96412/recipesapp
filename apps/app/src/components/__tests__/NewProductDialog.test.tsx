import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { StyleSheet } from 'react-native';
import { NewProductDialog } from '../products/NewProductDialog';
import { i18n } from '../../lib/i18n';

jest.mock('../../lib/api', () => ({ ...jest.requireActual('../../lib/api'), apiGet: jest.fn().mockResolvedValue([]), apiSend: jest.fn() }));

beforeEach(async () => { await i18n.changeLanguage('en'); });

it('the new product dialog has Save and Back in a footer below the scrolling fields, on the left, and Back closes it', async () => {
  const onClose = jest.fn();
  await render(<><NewProductDialog visible initialName="Chilihiutale" onCreated={jest.fn()} onClose={onClose} /><PortalHost /></>);
  const bar = screen.getByTestId('dialog-actions');
  expect(within(bar).getByRole('button', { name: 'Save' })).toBeTruthy();
  const row = screen.getByTestId('product-form-actions');
  expect(StyleSheet.flatten(row.props.style).justifyContent).toBe('flex-start');
  await fireEvent.press(within(bar).getByRole('button', { name: 'Back' }));
  expect(onClose).toHaveBeenCalled();
});
