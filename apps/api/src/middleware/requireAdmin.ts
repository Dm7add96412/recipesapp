import { createMiddleware } from 'hono/factory';
import type { Auth } from '../auth';

export type AdminEnv = { Variables: { user: { id: string; email: string } } };

export function requireAdmin(auth: Auth) {
  return createMiddleware<AdminEnv>(async (c, next) => {
    const s = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!s) return c.json({ error: 'unauthorized' }, 401);
    c.set('user', { id: s.user.id, email: s.user.email });
    await next();
  });
}
