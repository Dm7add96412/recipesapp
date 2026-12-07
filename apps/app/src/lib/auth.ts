import { createAuthClient } from 'better-auth/react';
import { queryClient } from './query';

const origin = typeof window !== 'undefined' && window.location ? window.location.origin : 'http://localhost:8081';
export const authClient = createAuthClient({ baseURL: `${origin}/api/auth` });

/** Sign-up is disabled on the server, so any signed-in user is the admin. */
export function useSession(): { isAdmin: boolean; loading: boolean; refresh(): Promise<unknown> } {
  const { data, isPending, isRefetching, refetch } = authClient.useSession();
  return { isAdmin: !!data?.user, loading: isPending || isRefetching, refresh: () => refetch() };
}

export async function signIn(email: string, password: string): Promise<{ ok: boolean }> {
  const res = await authClient.signIn.email({ email, password });
  return { ok: !res.error };
}

export async function signOut(): Promise<void> {
  await authClient.signOut();
  queryClient.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin') });
}
