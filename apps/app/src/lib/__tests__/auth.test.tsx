import { render, screen, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AdminGuard } from '../../components/AdminGuard';
import { LoginForm } from '../../components/LoginForm';
import { Header } from '../../components/Header';
import * as auth from '../auth';
import { i18n } from '../i18n';

jest.mock('../auth', () => ({ useSession: jest.fn(), signIn: jest.fn(), signOut: jest.fn() }));
let mockPathname = '/admin/products';
jest.mock('expo-router', () => {
  const { Text: RNText } = require('react-native');
  return {
    Redirect: ({ href }: { href: string }) => <RNText>{`redirect:${href}`}</RNText>,
    usePathname: () => mockPathname,
    // asChild: the child (a Button) becomes the link, as in expo-router; the href lands in accessibilityHint for the test.
    Link: ({ children, href, asChild }: { children: React.ReactElement; href: string; asChild?: boolean }) =>
      asChild ? require('react').cloneElement(children, { accessibilityHint: String(href) })
        : <RNText accessibilityHint={String(href)}>{children}</RNText>,
    router: { replace: jest.fn() },
  };
});

const useSession = auth.useSession as jest.Mock;
const signIn = auth.signIn as jest.Mock;
beforeEach(async () => { jest.clearAllMocks(); await i18n.changeLanguage('en'); });

it('re-checks the session once, then redirects to login when there is none', async () => {
  const refresh = jest.fn().mockResolvedValue(undefined);
  useSession.mockReturnValue({ isAdmin: false, loading: false, refresh });
  await render(<AdminGuard><Text>secret</Text></AdminGuard>);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('redirect:/login?next=%2Fadmin%2Fproducts')).toBeTruthy();
  expect(screen.queryByText('secret')).toBeNull();
});
it('re-checks only once even though loading flips while it refetches', async () => {
  let resolve!: () => void;
  const refresh = jest.fn(() => new Promise<void>((r) => { resolve = r; }));
  useSession.mockReturnValue({ isAdmin: false, loading: false, refresh });
  const { rerender } = await render(<AdminGuard><Text>secret</Text></AdminGuard>);
  useSession.mockReturnValue({ isAdmin: false, loading: true, refresh });
  await rerender(<AdminGuard><Text>secret</Text></AdminGuard>);
  useSession.mockReturnValue({ isAdmin: false, loading: false, refresh });
  await rerender(<AdminGuard><Text>secret</Text></AdminGuard>);
  resolve();
  expect(await screen.findByText(/redirect:/)).toBeTruthy();
  expect(refresh).toHaveBeenCalledTimes(1);
});
it('does not redirect when the re-check finds the fresh session (just signed in)', async () => {
  let resolve!: () => void;
  const refresh = jest.fn(() => new Promise<void>((r) => { resolve = r; }));
  useSession.mockReturnValue({ isAdmin: false, loading: false, refresh });
  const { rerender } = await render(<AdminGuard><Text>secret</Text></AdminGuard>);
  expect(screen.queryByText(/redirect/)).toBeNull();
  useSession.mockReturnValue({ isAdmin: true, loading: false, refresh });
  await rerender(<AdminGuard><Text>secret</Text></AdminGuard>);
  resolve();
  expect(await screen.findByText('secret')).toBeTruthy();
  expect(screen.queryByText(/redirect/)).toBeNull();
});
it('renders children for the admin and nothing while loading', async () => {
  useSession.mockReturnValue({ isAdmin: false, loading: true, refresh: jest.fn() });
  const { rerender } = await render(<AdminGuard><Text>secret</Text></AdminGuard>);
  expect(screen.queryByText(/redirect|secret/)).toBeNull();
  useSession.mockReturnValue({ isAdmin: true, loading: false });
  await rerender(<AdminGuard><Text>secret</Text></AdminGuard>);
  expect(screen.getByText('secret')).toBeTruthy();
});
it('shows a wrong-password error without clearing the email', async () => {
  signIn.mockResolvedValue({ ok: false });
  const onSuccess = jest.fn();
  await render(<LoginForm onSuccess={onSuccess} />);
  await fireEvent.changeText(screen.getByLabelText('Email'), 'me@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong-password');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(signIn).toHaveBeenCalledWith('me@example.com', 'wrong-password');
  expect(await screen.findByText('Wrong email or password.')).toBeTruthy();
  expect(screen.getByLabelText('Email').props.value).toBe('me@example.com');
  expect(onSuccess).not.toHaveBeenCalled();
});
it('calls onSuccess after a good sign in', async () => {
  signIn.mockResolvedValue({ ok: true });
  const onSuccess = jest.fn();
  await render(<LoginForm onSuccess={onSuccess} />);
  await fireEvent.changeText(screen.getByLabelText('Email'), 'me@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'right-password');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(onSuccess).toHaveBeenCalled();
});

it('header shows Admin and Sign out only when signed in', async () => {
  useSession.mockReturnValue({ isAdmin: false, loading: false });
  const { rerender } = await render(<Header />);
  expect(screen.queryByText('Admin')).toBeNull();
  expect(screen.queryByText('Sign out')).toBeNull();
  expect(screen.getByRole('button', { name: 'Log in' }).props.accessibilityHint).toBe('/login');
  expect(screen.getByText('EN')).toBeTruthy();
  useSession.mockReturnValue({ isAdmin: true, loading: false });
  await rerender(<Header />);
  expect(screen.getByText('Admin')).toBeTruthy();
  expect(screen.queryByText('Log in')).toBeNull();
  await fireEvent.press(screen.getByText('Sign out'));
  expect(auth.signOut).toHaveBeenCalled();
});

it('header hides the log in link on the login page and while the session loads', async () => {
  useSession.mockReturnValue({ isAdmin: false, loading: true });
  const { rerender } = await render(<Header />);
  expect(screen.queryByText('Log in')).toBeNull();
  mockPathname = '/login';
  useSession.mockReturnValue({ isAdmin: false, loading: false });
  await rerender(<Header />);
  expect(screen.queryByText('Log in')).toBeNull();
  mockPathname = '/admin/products';
});

it('on a narrow phone the signed-in header shows icon-only buttons that keep their names', async () => {
  const rn = require('react-native');
  const spy = jest.spyOn(rn, 'useWindowDimensions').mockReturnValue({ width: 360, height: 780, scale: 1, fontScale: 1 });
  useSession.mockReturnValue({ isAdmin: true, loading: false });
  await render(<Header />);
  expect(screen.queryByText('Sign out')).toBeNull();
  expect(screen.queryByText('Admin')).toBeNull();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
  expect(screen.getByLabelText('Admin')).toBeTruthy();
  spy.mockRestore();
});
