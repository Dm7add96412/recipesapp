import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AppDeps } from '../app';
import { HttpError } from '../http';
import { runFineliSync, syncHistory, SyncInProgressError } from '../fineli/importer';

export function adminFineliRoutes(deps: AppDeps) {
  const r = new Hono();
  r.post('/sync', bodyLimit({ maxSize: 50 * 1024 * 1024, onError: (c) => c.json({ error: 'file_too_large' }, 413) }), async (c) => {
    const body = await c.req.parseBody();
    const file = body.file;
    if (!(file instanceof File)) throw new HttpError(400, { error: 'file_required' });
    try {
      return c.json(await runFineliSync(deps.db, new Uint8Array(await file.arrayBuffer()), file.name));
    } catch (e) {
      if (e instanceof SyncInProgressError) throw new HttpError(409, { error: 'sync_running' });
      throw e;
    }
  });
  r.get('/syncs', async (c) => c.json(await syncHistory(deps.db)));
  return r;
}
