import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestContext, seedAdmin, loginAsAdmin, makeFood, insertRecipeUsing, client, type TestContext } from './helpers';
import { foods } from '../src/db/schema';

let ctx: TestContext; let c: ReturnType<typeof client>; let anon: ReturnType<typeof client>;
const onFoodsChanged = vi.fn(async () => {});
beforeEach(async () => {
  onFoodsChanged.mockClear();
  ctx = await createTestContext({ hooks: { onFoodsChanged } });
  await seedAdmin(ctx.db);
  c = client(ctx.app, await loginAsAdmin(ctx.app));
  anon = client(ctx.app);
});
afterEach(async () => { await ctx.close(); });

const syrup = {
  name: { en: 'Sugar-free syrup', fi: 'Sokeriton siirappi' }, brand: 'Acme',
  per100g: { kcal: 2, protein: 0, carbs: 0.5, fat: 0, sugar: 0, satFat: null, fibre: null, salt: 0.1 },
  gramsPerDl: 110, portions: [{ key: 'pump', label: { en: 'pump' }, grams: 5 }],
};

it('creates a custom product and reads it back', async () => {
  const res = await c.post('/api/admin/foods', syrup);
  expect(res.status).toBe(201);
  const created = await res.json() as any;
  const got = await anon.getJson(`/api/foods/${created.id}`);
  expect(got).toMatchObject({ source: 'custom', name: syrup.name, brand: 'Acme', retired: false,
    conversion: { gramsPerDl: 110, portions: syrup.portions } });
  expect(got.per100g).toEqual(syrup.per100g);
});
it('rejects an invalid product with 400', async () => {
  expect((await c.post('/api/admin/foods', { ...syrup, per100g: { ...syrup.per100g, kcal: null } })).status).toBe(400);
});
it('returns 404 for an unknown food', async () => {
  expect((await anon.get(`/api/foods/${crypto.randomUUID()}`)).status).toBe(404);
});
it('updates a custom food and calls onFoodsChanged', async () => {
  const f = await makeFood(ctx.db);
  const res = await c.put(`/api/admin/foods/${f.id}`, { ...syrup, per100g: { ...syrup.per100g, kcal: 50 } });
  expect(res.status).toBe(200);
  expect((await res.json() as any).per100g.kcal).toBe(50);
  expect(onFoodsChanged).toHaveBeenCalledWith([f.id]);
});
it('refuses to fully edit a Fineli food', async () => {
  const f = await makeFood(ctx.db, { source: 'fineli', fineliId: 7 });
  expect((await c.put(`/api/admin/foods/${f.id}`, syrup)).status).toBe(400);
});
it('refuses to delete a product a recipe uses (Review Focus 4)', async () => {
  const food = await makeFood(ctx.db);
  await insertRecipeUsing(ctx.db, food.id, { slug: 'smoothie', title: { en: 'Smoothie' } });
  const res = await c.del(`/api/admin/foods/${food.id}`);
  expect(res.status).toBe(409);
  expect(await res.json()).toMatchObject({ error: 'food_in_use', recipes: [{ slug: 'smoothie', title: { en: 'Smoothie' } }] });
});
it('deletes an unused custom product', async () => {
  const food = await makeFood(ctx.db);
  expect((await c.del(`/api/admin/foods/${food.id}`)).status).toBe(204);
  expect((await anon.get(`/api/foods/${food.id}`)).status).toBe(404);
});
it('conversion patch on a Fineli food writes overrides and keeps imported values', async () => {
  const f = await makeFood(ctx.db, { source: 'fineli', fineliId: 1, gramsPerDl: 50 });
  expect((await c.patch(`/api/admin/foods/${f.id}/conversion`, { gramsPerDl: 60, portions: [] })).status).toBe(200);
  const [row] = await ctx.db.select().from(foods).where(eq(foods.id, f.id));
  expect(row!.gramsPerDl).toBe(50); expect(row!.gramsPerDlOverride).toBe(60);
  expect((await anon.getJson(`/api/foods/${f.id}`)).conversion.gramsPerDl).toBe(60);
  expect(onFoodsChanged).toHaveBeenCalledWith([f.id]);
});
it('conversion patch on a custom food writes base columns', async () => {
  const f = await makeFood(ctx.db);
  await c.patch(`/api/admin/foods/${f.id}/conversion`, { gramsPerDl: 80, portions: [] });
  const [row] = await ctx.db.select().from(foods).where(eq(foods.id, f.id));
  expect(row!.gramsPerDl).toBe(80); expect(row!.gramsPerDlOverride).toBeNull();
});
it('setting groups on a Fineli food locks them', async () => {
  const f = await makeFood(ctx.db, { source: 'fineli', fineliId: 2 });
  const g = await (await c.post('/api/admin/groups', { name: { en: 'Dairy', fi: 'Maitotuotteet' } })).json() as any;
  expect((await c.put(`/api/admin/foods/${f.id}/groups`, { groupIds: [g.id] })).status).toBe(200);
  const [row] = await ctx.db.select().from(foods).where(eq(foods.id, f.id));
  expect(row!.groupsLocked).toBe(true);
  expect((await anon.getJson(`/api/foods/${f.id}`)).groupIds).toEqual([g.id]);
  expect(onFoodsChanged).not.toHaveBeenCalled();
});
it('admin food routes need a session', async () => {
  expect((await anon.post('/api/admin/foods', syrup)).status).toBe(401);
});

it('lists only custom products for the admin', async () => {
  await makeFood(ctx.db, { source: 'fineli', fineliId: 1, nameFi: 'Raejuusto', nameEn: 'Cottage cheese' });
  await c.post('/api/admin/foods', syrup);
  await c.post('/api/admin/foods', { ...syrup, name: { en: 'Almond butter' }, brand: undefined });
  const res = await c.get('/api/admin/foods?source=custom');
  expect(res.status).toBe(200);
  const list = await res.json() as Array<{ source: string; name: { en?: string } }>;
  expect(list.map((f) => f.name.en)).toEqual(['Almond butter', 'Sugar-free syrup']);
  expect(list.every((f) => f.source === 'custom')).toBe(true);
  expect((await anon.get('/api/admin/foods?source=custom')).status).toBe(401);
});
