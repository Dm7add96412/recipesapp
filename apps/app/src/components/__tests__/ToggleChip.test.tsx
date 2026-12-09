import { render, screen, fireEvent } from '@testing-library/react-native';
import { ToggleChip } from '../ToggleChip';
import { RemovableBadge } from '../RemovableBadge';

it('ToggleChip is a checkbox that reports its state and toggles on press', async () => {
  const onPress = jest.fn();
  await render(<ToggleChip label="Sweet" selected onPress={onPress} />);
  const chip = screen.getByRole('checkbox', { name: 'Sweet' });
  expect(chip.props.accessibilityState).toMatchObject({ checked: true });
  await fireEvent.press(chip);
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('RemovableBadge shows its label and removes on press', async () => {
  const onRemove = jest.fn();
  await render(<RemovableBadge label="Nuts" removeLabel="Remove Nuts" onRemove={onRemove} />);
  expect(screen.getByText('Nuts')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Remove Nuts' }));
  expect(onRemove).toHaveBeenCalledTimes(1);
});
