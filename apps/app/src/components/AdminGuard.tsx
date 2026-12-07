import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Redirect, usePathname } from 'expo-router';
import { useSession } from '../lib/auth';

/**
 * Admin-only area. Right after sign-in the client's session store can lag behind the cookie,
 * so a "no session" answer is re-checked once with the server before redirecting to /login.
 */
export function AdminGuard({ children }: { children: ReactNode }) {
  const { isAdmin, loading, refresh } = useSession();
  const pathname = usePathname();
  const [rechecked, setRechecked] = useState(false);
  const started = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  useEffect(() => {
    if (loading || isAdmin || started.current) return;
    started.current = true;
    void refresh().catch(() => {}).finally(() => { if (mounted.current) setRechecked(true); });
  }, [loading, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isAdmin) return <>{children}</>;
  if (loading || !rechecked) return null;
  return <Redirect href={`/login?next=${encodeURIComponent(pathname)}`} />;
}
