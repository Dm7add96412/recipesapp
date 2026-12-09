import { render, screen } from '@testing-library/react-native';
import { Field } from '../Field';

it('labels its input', async () => {
  await render(<Field label="Brand" value="" onChangeText={() => {}} />);
  expect(screen.getByLabelText('Brand').props.value).toBe('');
  expect(screen.getByText('Brand')).toBeTruthy();
});

it('shows its error and marks the input invalid', async () => {
  await render(<Field label="Energy" value="x" onChangeText={() => {}} error="Required" />);
  expect(screen.getByText('Required')).toBeTruthy();
  expect(screen.getByLabelText('Energy').props['aria-invalid']).toBe(true);
});
