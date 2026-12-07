import { render, screen } from '@testing-library/react-native';
import { LangBadge } from '../LangBadge';

it('LangBadge shows the fallback language', async () => {
  await render(<LangBadge lang="fi" />);
  expect(screen.getByText('FI')).toBeTruthy();
});
