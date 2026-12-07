import { Hono } from 'hono';
import type { Db } from './db/client';
import type { Auth } from './auth';
import { requireAdmin, type AdminEnv } from './middleware/requireAdmin';
import { HttpError } from './http';
import { publicFoodRoutes, adminFoodRoutes } from './routes/foods';
import { publicGroupRoutes, adminGroupRoutes } from './routes/groups';

export interface AppHooks { onFoodsChanged?(foodIds: string[]): Promise<void> }
export interface AppDeps { db: Db; auth: Auth; hooks?: AppHooks }

export function createApp(deps: AppDeps): Hono {
  const app = new Hono();
  const api = new Hono();
  api.get('/health', (c) => c.json({ ok: true }));
  api.on(['GET', 'POST'], '/auth/*', (c) => deps.auth.handler(c.req.raw));

  api.route('/foods', publicFoodRoutes(deps));
  api.route('/groups', publicGroupRoutes(deps));

  const admin = new Hono<AdminEnv>();
  admin.use('*', requireAdmin(deps.auth));
  admin.get('/ping', (c) => c.json({ ok: true }));
  admin.route('/foods', adminFoodRoutes(deps));
  admin.route('/groups', adminGroupRoutes(deps));
  api.route('/admin', admin);

  api.notFound((c) => c.json({ error: 'not_found' }, 404));
  app.route('/api', api);
  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json(err.body, err.status);
    console.error(err);
    return c.json({ error: 'internal' }, 500);
  });
  return app;
}
