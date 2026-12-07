import { it, expect, beforeEach, afterEach } from 'vitest';
import { createTestContext, seedAdmin, loginAsAdmin, makeFood, client, type TestContext } from './helpers';

let ctx: TestContext; let c: ReturnType<typeof client>; let anon: ReturnType<typeof client>;
beforeEach(async () => {
  ctx = await createTestContext(); await seedAdmin(ctx.db);
  c = client(ctx.app, await loginAsAdmin(ctx.app)); anon = client(ctx.app);
});
afterEach(async () => { await ctx.close(); });

const recipe = (over: Record<string, unknown> = {}) => ({
  title: { en: 'Cottage cheese pancakes', fi: 'Raejuustolätyt' }, servings: 2, totalMinutes: 20, equipment: ['stovetop'],
  category: 'breakfast', tags: [], steps: [{ text: { en: 'Mix.', fi: 'Sekoita.' } }], ...over,
});

it('saves a recipe and caches per-serving nutrition', async () => {
  const cheese = await makeFood(ctx.db, { nameFi: 'Raejuusto', kcal: 100, protein: 12 });
  const egg = await makeFood(ctx.db, { nameFi: 'Kananmuna', kcal: 140, portions: [{ key: 'medium', label: { en: 'medium' }, grams: 50 }] });
  const r = await c.post('/api/admin/recipes', recipe({ ingredients: [
    { foodId: cheese.id, amount: 200, unit: 'g' }, { foodId: egg.id, amount: 1, unit: 'portion', portionKey: 'medium' }] }));
  expect(r.status).toBe(201);
  const d = await r.json() as any;
  expect(d.nutrition.perServing.kcal).toBe(135);
  expect(d.nutrition.incomplete).toEqual([]);
  expect(d.slug).toBe('cottage-cheese-pancakes');
  expect(d.ingredients.map((i: any) => i.grams)).toEqual([200, 50]);
  expect(d.ingredients[1].food.name.fi).toBe('Kananmuna');
  expect(d.missingLangs).toEqual([]);
});
it('keeps unconvertible lines and marks nutrition incomplete', async () => {
  const flour = await makeFood(ctx.db, { nameFi: 'Mantelijauho', gramsPerDl: null });
  const d = await (await c.post('/api/admin/recipes', recipe({ ingredients: [{ foodId: flour.id, amount: 2, unit: 'dl' }] }))).json() as any;
  expect(d.ingredients[0].grams).toBeNull();
  expect(d.nutrition.incomplete).toEqual(['kcal', 'protein', 'carbs', 'sugar', 'fat', 'satFat', 'fibre', 'salt']);
  expect(d.nutrition.missing).toEqual([{ index: 0, reason: 'no_grams' }]);
});
it('rejects unknown foods with 400', async () => {
  const r = await c.post('/api/admin/recipes', recipe({ ingredients: [{ foodId: crypto.randomUUID(), amount: 1, unit: 'g' }] }));
  expect(r.status).toBe(400);
  expect(await r.json()).toMatchObject({ error: 'unknown_food' });
});
it('generates unique slugs and keeps the slug on update', async () => {
  const f = await makeFood(ctx.db);
  const body = recipe({ title: { en: 'Äiti’s Pie!' }, ingredients: [{ foodId: f.id, amount: 1, unit: 'g' }] });
  const a = await (await c.post('/api/admin/recipes', body)).json() as any;
  const b = await (await c.post('/api/admin/recipes', body)).json() as any;
  expect([a.slug, b.slug]).toEqual(['aitis-pie', 'aitis-pie-2']);
  const upd = await (await c.put(`/api/admin/recipes/${a.id}`, { ...body, title: { en: 'Renamed' } })).json() as any;
  expect(upd.slug).toBe('aitis-pie');
  expect(upd.title).toEqual({ en: 'Renamed' });
});
it('records missing translations', async () => {
  const f = await makeFood(ctx.db);
  const d = await (await c.post('/api/admin/recipes', recipe({ title: { en: 'Only English' }, steps: [{ text: { en: 'Go.' } }],
    ingredients: [{ foodId: f.id, amount: 1, unit: 'g' }] }))).json() as any;
  expect(d.missingLangs).toEqual(['fi']);
});
it('recalculates recipes when a used custom food changes', async () => {
  const f = await makeFood(ctx.db, { kcal: 100 });
  const d = await (await c.post('/api/admin/recipes', recipe({ servings: 1, ingredients: [{ foodId: f.id, amount: 100, unit: 'g' }] }))).json() as any;
  expect(d.nutrition.perServing.kcal).toBe(100);
  const per100g = { kcal: 200, protein: 1, carbs: 1, fat: 1, sugar: null, satFat: null, fibre: null, salt: null };
  expect((await c.put(`/api/admin/foods/${f.id}`, { name: { en: 'X' }, per100g })).status).toBe(200);
  const after = await anon.getJson(`/api/recipes/${d.slug}`);
  expect(after.nutrition.perServing.kcal).toBe(200);
  expect(after.nutrition.incomplete).toEqual(['sugar', 'satFat', 'fibre', 'salt']);
});
it('recalculates grams when a conversion is added', async () => {
  const f = await makeFood(ctx.db, { gramsPerDl: null });
  const d = await (await c.post('/api/admin/recipes', recipe({ ingredients: [{ foodId: f.id, amount: 1, unit: 'dl' }] }))).json() as any;
  await c.patch(`/api/admin/foods/${f.id}/conversion`, { gramsPerDl: 50, portions: [] });
  expect((await anon.getJson(`/api/recipes/${d.slug}`)).ingredients[0].grams).toBe(50);
});
it('public GET by slug, 404 for unknown; admin GET by id; delete', async () => {
  const f = await makeFood(ctx.db);
  const d = await (await c.post('/api/admin/recipes', recipe({ ingredients: [{ foodId: f.id, amount: 1, unit: 'g' }] }))).json() as any;
  expect((await anon.getJson(`/api/recipes/${d.slug}`)).id).toBe(d.id);
  expect((await anon.get('/api/recipes/nope')).status).toBe(404);
  expect((await c.getJson(`/api/admin/recipes/${d.id}`)).slug).toBe(d.slug);
  expect((await anon.post('/api/admin/recipes', recipe())).status).toBe(401);
  expect((await c.del(`/api/admin/recipes/${d.id}`)).status).toBe(204);
  expect((await anon.get(`/api/recipes/${d.slug}`)).status).toBe(404);
});
