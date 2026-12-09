import { render, screen } from '@testing-library/react-native';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

it('renders shadcn Button and Badge', async () => {
  await render(<><Button><Text>Go</Text></Button><Badge><Text>New</Text></Badge></>);
  expect(screen.getByRole('button', { name: 'Go' })).toBeTruthy();
  expect(screen.getByText('New')).toBeTruthy();
});

it('cn merges conflicting Tailwind classes', () => {
  expect(cn('px-2', 'px-4')).toBe('px-4');
});

it('Badge has a success variant', async () => {
  const { badgeVariants } = jest.requireActual('@/components/ui/badge');
  expect(badgeVariants({ variant: 'success' })).toContain('bg-success');
});
