import { render, screen, act } from '@testing-library/react-native';
import { Button } from '../Button';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('a short busy spell shows no spinner, so the button does not flicker', async () => {
  const { rerender } = await render(<Button label="Save" onPress={() => {}} busy />);
  expect(screen.queryByTestId('button-spinner')).toBeNull();
  await rerender(<Button label="Save" onPress={() => {}} />);
  await act(() => jest.advanceTimersByTime(1000));
  expect(screen.queryByTestId('button-spinner')).toBeNull();
});

it('a long busy spell shows the spinner over the label, keeping the label for width', async () => {
  await render(<Button label="Save" onPress={() => {}} busy />);
  await act(() => jest.advanceTimersByTime(400));
  expect(screen.getByTestId('button-spinner')).toBeTruthy();
  expect(screen.getByText('Save')).toBeTruthy();
});

it('is not pressable while busy', async () => {
  const onPress = jest.fn();
  await render(<Button label="Save" onPress={onPress} busy />);
  expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(true);
});
