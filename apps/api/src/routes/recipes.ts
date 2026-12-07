import { Hono } from 'hono';
import { recipeInputSchema, fromFilterQuery } from '@recipes/shared';
import { listRecipes } from '../services/recipeQuery';
import type { AppDeps } from '../app';
import { parseBody, idParam, HttpError } from '../http';
import { saveRecipe, getRecipeBySlug, getRecipeById, deleteRecipe } from '../services/recipes';

export function publicRecipeRoutes(deps: AppDeps) {
  const r = new Hono();
  r.get('/', async (c) => {
    const query = c.req.query();
    const lang = query.lang === 'fi' ? 'fi' : 'en';
    return c.json({ recipes: await listRecipes(deps.db, fromFilterQuery(query), lang) });
  });
  r.get('/:slug', async (c) => {
    const rec = await getRecipeBySlug(deps.db, c.req.param('slug'));
    if (!rec) throw new HttpError(404, { error: 'not_found' });
    return c.json(rec);
  });
  return r;
}

export function adminRecipeRoutes(deps: AppDeps) {
  const r = new Hono();
  r.get('/:id', async (c) => {
    const rec = await getRecipeById(deps.db, idParam(c));
    if (!rec) throw new HttpError(404, { error: 'not_found' });
    return c.json(rec);
  });
  r.post('/', async (c) => c.json(await saveRecipe(deps.db, await parseBody(c, recipeInputSchema)), 201));
  r.put('/:id', async (c) => {
    const id = idParam(c);
    return c.json(await saveRecipe(deps.db, await parseBody(c, recipeInputSchema), id));
  });
  r.delete('/:id', async (c) => { await deleteRecipe(deps.db, idParam(c)); return c.body(null, 204); });
  return r;
}
