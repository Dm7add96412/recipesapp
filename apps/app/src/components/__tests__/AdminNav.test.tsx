import type { ReactElement } from 'react';
import { render, screen } from '@testing-library/react-native';
import { AdminNav } from '../admin/AdminNav';
import { i18n } from '../../lib/i18n';

let mockPath = '/admin';
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  const { cloneElement } = require('react');
  return {
    usePathname: () => mockPath,
    // asChild: the child (a Button) becomes the link, as in expo-router; the href lands in accessibilityHint for the test.
    Link: ({ children, href, asChild, ...rest }: { children: ReactElement; href: string; asChild?: boolean }) =>
      asChild ? cloneElement(children, { ...rest, accessibilityHint: String(href) } as never)
        : <Text {...rest} accessibilityHint={String(href)}>{children}</Text>,
  };
});

beforeEach(async () => { await i18n.changeLanguage('en'); });

const SECTIONS = ['Overview', 'New recipe', 'Import recipe', 'Products', 'Groups'];
const tab = (label: string) => screen.getByRole('tab', { name: label });
const selected = (label: string) => !!tab(label).props.accessibilityState?.selected;

it('links every admin section', async () => {
  mockPath = '/admin';
  await render(<AdminNav />);
  expect(SECTIONS.map((l) => tab(l).props.accessibilityHint))
    .toEqual(['/admin', '/admin/recipes/new', '/admin/import', '/admin/products', '/admin/groups']);
  expect(selected('Overview')).toBe(true);
  expect(selected('Products')).toBe(false);
});

it('has a separate back-to-recipes button that is not one of the tabs', async () => {
  mockPath = '/admin';
  await render(<AdminNav />);
  const back = screen.getByRole('link', { name: 'Recipes' });
  expect(back.props.accessibilityHint).toBe('/');
  expect(screen.getAllByRole('tab')).toHaveLength(5);
  expect(screen.queryByRole('tab', { name: /Recipes$/ })).toBeNull();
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
  for (const o of SECTIONS.filter((l) => l !== label)) expect(selected(o)).toBe(false);
});
