import { render, screen } from '@testing-library/react-native';
import { AdminNav } from '../admin/AdminNav';
import { i18n } from '../../lib/i18n';

let mockPath = '/admin';
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  return {
    usePathname: () => mockPath,
    Link: ({ children, href, accessibilityState }: { children: React.ReactNode; href: string; accessibilityState?: { selected?: boolean } }) =>
      <Text accessibilityHint={String(href)} accessibilityState={accessibilityState}>{children}</Text>,
  };
});

beforeEach(async () => { await i18n.changeLanguage('en'); });

const selected = (label: string) => !!screen.getByText(label).props.accessibilityState?.selected;

it('links every admin section and back to the public recipes', async () => {
  mockPath = '/admin';
  await render(<AdminNav />);
  const links = ['← Recipes', 'Overview', 'New recipe', 'Import recipe', 'Products', 'Groups']
    .map((l) => screen.getByText(l).props.accessibilityHint);
  expect(links).toEqual(['/', '/admin', '/admin/recipes/new', '/admin/import', '/admin/products', '/admin/groups']);
  expect(selected('Overview')).toBe(true);
  expect(selected('Products')).toBe(false);
});

it.each([
  ['/admin/products/abc', 'Products'],
  ['/admin/recipes/new', 'New recipe'],
  ['/admin/recipes/123', 'Overview'],
  ['/admin/groups', 'Groups'],
  ['/admin/import', 'Import recipe'],
])('highlights the current section on %s', async (path, label) => {
  mockPath = path;
  await render(<AdminNav />);
  expect(selected(label)).toBe(true);
  const others = ['Overview', 'New recipe', 'Import recipe', 'Products', 'Groups'].filter((l) => l !== label);
  for (const o of others) expect(selected(o)).toBe(false);
});
