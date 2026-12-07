import type { ReactNode } from 'react';
import { Redirect, usePathname } from 'expo-router';
import { useSession } from '../lib/auth';

export function AdminGuard({ children }: { children: ReactNode }) {
  const { isAdmin, loading } = useSession();
  const pathname = usePathname();
  if (loading) return null;
  if (!isAdmin) return <Redirect href={`/login?next=${encodeURIComponent(pathname)}`} />;
  return <>{children}</>;
}
