import { Hono } from 'hono';
import type { Db } from './db/client';

export interface AppHooks { onFoodsChanged?(foodIds: string[]): Promise<void> }
export interface AppDeps { db: Db; auth: unknown; hooks?: AppHooks }

export function createApp(deps: AppDeps): Hono {
  const app = new Hono();
  const api = new Hono();
  api.get('/health', (c) => c.json({ ok: true }));
  api.notFound((c) => c.json({ error: 'not_found' }, 404));
  app.route('/api', api);
  void deps;
  return app;
}
