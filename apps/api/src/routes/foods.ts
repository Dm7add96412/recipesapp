import { Hono } from 'hono';
import { z } from 'zod';
import { customFoodInputSchema, foodConversionPatchSchema } from '@recipes/shared';
import type { AppDeps } from '../app';
import { parseBody, idParam, HttpError } from '../http';
import { searchFoods } from '../services/search';
import { getFood, createCustomFood, updateCustomFood, deleteCustomFood, patchConversion, setFoodGroups, listCustomFoods } from '../services/foods';

export function publicFoodRoutes(deps: AppDeps) {
  const r = new Hono();
  r.get('/search', async (c) => {
    const q = (c.req.query('q') ?? '').trim();
    if (q.length < 2) throw new HttpError(400, { error: 'query_too_short' });
    return c.json(await searchFoods(deps.db, q));
  });
  r.get('/:id', async (c) => {
    const food = await getFood(deps.db, idParam(c));
    if (!food) throw new HttpError(404, { error: 'not_found' });
    return c.json(food);
  });
  return r;
}

export function adminFoodRoutes(deps: AppDeps) {
  const r = new Hono();
  const changed = (ids: string[]) => deps.hooks?.onFoodsChanged?.(ids);
  r.get('/', async (c) => {
    if (c.req.query('source') !== 'custom') throw new HttpError(400, { error: 'unsupported_source' });
    return c.json(await listCustomFoods(deps.db));
  });
  r.post('/', async (c) => c.json(await createCustomFood(deps.db, await parseBody(c, customFoodInputSchema)), 201));
  r.put('/:id', async (c) => {
    const id = idParam(c);
    const food = await updateCustomFood(deps.db, id, await parseBody(c, customFoodInputSchema));
    await changed([id]);
    return c.json(food);
  });
  r.delete('/:id', async (c) => { await deleteCustomFood(deps.db, idParam(c)); return c.body(null, 204); });
  r.patch('/:id/conversion', async (c) => {
    const id = idParam(c);
    const food = await patchConversion(deps.db, id, await parseBody(c, foodConversionPatchSchema));
    await changed([id]);
    return c.json(food);
  });
  r.put('/:id/groups', async (c) => {
    const { groupIds } = await parseBody(c, z.object({ groupIds: z.array(z.uuid()) }));
    return c.json(await setFoodGroups(deps.db, idParam(c), groupIds));
  });
  return r;
}
