import { Hono } from 'hono';
import type { Db } from './db/client';
import type { Auth } from './auth';
import { requireAdmin, type AdminEnv } from './middleware/requireAdmin';

export interface AppHooks { onFoodsChanged?(foodIds: string[]): Promise<void> }
export interface AppDeps { db: Db; auth: Auth; hooks?: AppHooks }

export function createApp(deps: AppDeps): Hono {
  const app = new Hono();
  const api = new Hono();
  api.get('/health', (c) => c.json({ ok: true }));
  api.on(['GET', 'POST'], '/auth/*', (c) => deps.auth.handler(c.req.raw));

  const admin = new Hono<AdminEnv>();
  admin.use('*', requireAdmin(deps.auth));
  admin.get('/ping', (c) => c.json({ ok: true }));
  api.route('/admin', admin);

  api.notFound((c) => c.json({ error: 'not_found' }, 404));
  app.route('/api', api);
  return app;
}
