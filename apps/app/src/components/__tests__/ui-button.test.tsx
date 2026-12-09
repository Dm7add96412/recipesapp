import { render, screen, act, fireEvent } from '@testing-library/react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const save = (props: { busy?: boolean; onPress?: () => void }) => (
  <Button onPress={props.onPress ?? (() => {})} busy={props.busy}><Text>Save</Text></Button>
);

it('a short busy spell shows no spinner, so the button does not flicker', async () => {
  const { rerender } = await render(save({ busy: true }));
  expect(screen.queryByTestId('button-spinner')).toBeNull();
  await rerender(save({}));
  await act(() => jest.advanceTimersByTime(1000));
  expect(screen.queryByTestId('button-spinner')).toBeNull();
});

it('a long busy spell shows the spinner over the label, keeping the label for width', async () => {
  await render(save({ busy: true }));
  await act(() => jest.advanceTimersByTime(400));
  expect(screen.getByTestId('button-spinner')).toBeTruthy();
  expect(screen.getByText('Save')).toBeTruthy();
});

it('is not pressable while busy', async () => {
  const onPress = jest.fn();
  await render(save({ busy: true, onPress }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(onPress).not.toHaveBeenCalled();
});
