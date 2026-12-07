import { render, screen, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AdminGuard } from '../../components/AdminGuard';
import { LoginForm } from '../../components/LoginForm';
import { Header } from '../../components/Header';
import * as auth from '../auth';
import { i18n } from '../i18n';

jest.mock('../auth', () => ({ useSession: jest.fn(), signIn: jest.fn(), signOut: jest.fn() }));
jest.mock('expo-router', () => {
  const { Text: RNText } = require('react-native');
  return {
    Redirect: ({ href }: { href: string }) => <RNText>{`redirect:${href}`}</RNText>,
    usePathname: () => '/admin/products',
    Link: ({ children }: { children: React.ReactNode }) => <RNText>{children}</RNText>,
    router: { replace: jest.fn() },
  };
});

const useSession = auth.useSession as jest.Mock;
const signIn = auth.signIn as jest.Mock;
beforeEach(async () => { jest.clearAllMocks(); await i18n.changeLanguage('en'); });

it('redirects to login when no session', async () => {
  useSession.mockReturnValue({ isAdmin: false, loading: false });
  await render(<AdminGuard><Text>secret</Text></AdminGuard>);
  expect(screen.getByText('redirect:/login?next=%2Fadmin%2Fproducts')).toBeTruthy();
  expect(screen.queryByText('secret')).toBeNull();
});
it('renders children for the admin and nothing while loading', async () => {
  useSession.mockReturnValue({ isAdmin: false, loading: true });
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
  expect(screen.getByText('EN')).toBeTruthy();
  useSession.mockReturnValue({ isAdmin: true, loading: false });
  await rerender(<Header />);
  expect(screen.getByText('Admin')).toBeTruthy();
  await fireEvent.press(screen.getByText('Sign out'));
  expect(auth.signOut).toHaveBeenCalled();
});
