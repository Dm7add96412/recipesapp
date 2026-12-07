import { Hono } from 'hono';
import { groupInputSchema } from '@recipes/shared';
import type { AppDeps } from '../app';
import { parseBody, idParam } from '../http';
import { listGroups, createGroup, renameGroup, deleteGroup } from '../services/groups';

export function publicGroupRoutes(deps: AppDeps) {
  return new Hono().get('/', async (c) => c.json(await listGroups(deps.db)));
}

export function adminGroupRoutes(deps: AppDeps) {
  const r = new Hono();
  r.post('/', async (c) => c.json(await createGroup(deps.db, await parseBody(c, groupInputSchema)), 201));
  r.put('/:id', async (c) => { await renameGroup(deps.db, idParam(c), await parseBody(c, groupInputSchema)); return c.json({ ok: true }); });
  r.delete('/:id', async (c) => { await deleteGroup(deps.db, idParam(c)); return c.body(null, 204); });
  return r;
}
