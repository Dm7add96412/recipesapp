import { it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { recipeInputSchema, type Per100g } from '@recipes/shared';
import { createTestContext, seedAdmin, loginAsAdmin, makeFood, client, type TestContext } from './helpers';
import { importFineliDataset, runFineliSync } from '../src/fineli/importer';
import type { FineliDataset, FineliFood } from '../src/fineli/parse';
import { foods } from '../src/db/schema';
import { saveRecipe } from '../src/services/recipes';

const fixtureZip = new Uint8Array(readFileSync(fileURLToPath(new URL('./fixtures/fineli/fineli-fixture.zip', import.meta.url))));
let ctx: TestContext; let c: ReturnType<typeof client>; let anon: ReturnType<typeof client>;
beforeEach(async () => {
  ctx = await createTestContext(); await seedAdmin(ctx.db);
  c = client(ctx.app, await loginAsAdmin(ctx.app)); anon = client(ctx.app);
});
afterEach(async () => { await ctx.close(); });

const per = (kcal: number): Per100g => ({ kcal, protein: 1, carbs: 1, sugar: 1, fat: 1, satFat: 1, fibre: 1, salt: 0 });
const food = (fineliId: number, o: Partial<FineliFood> & { kcal?: number } = {}): FineliFood => ({
  fineliId, nameFi: `Ruoka ${fineliId}`, nameEn: `Food ${fineliId}`, classCode: 'EGG', per100g: per(o.kcal ?? 50),
  gramsPerDl: null, portions: [], ...o,
});
const ds = (list: FineliFood[], classes = [{ code: 'EGG', nameFi: 'Kananmunat', nameEn: 'Chicken eggs' }, { code: 'BERRY', nameFi: 'Marjat', nameEn: 'Berries' }]): FineliDataset =>
  ({ version: '20.0', foods: list, classes });
const byFineliId = async (id: number) => (await ctx.db.select().from(foods).where(eq(foods.fineliId, id)))[0]!;
const recipeWith = (foodId: string) => saveRecipe(ctx.db, recipeInputSchema.parse({ title: { en: 'R' }, servings: 1, totalMinutes: 1,
  equipment: [], category: 'sweet', ingredients: [{ foodId, amount: 100, unit: 'g' }], steps: [{ text: { en: 'Go' } }] }));

it('adds then updates without touching overrides', async () => {
  expect(await importFineliDataset(ctx.db, ds([food(1, { kcal: 50 })]))).toMatchObject({ added: 1, updated: 0 });
  const f = await byFineliId(1);
  await c.patch(`/api/admin/foods/${f.id}/conversion`, { gramsPerDl: 70, portions: [] });
  const counts = await importFineliDataset(ctx.db, ds([food(1, { kcal: 55, gramsPerDl: 40 })]));
  expect(counts).toMatchObject({ added: 0, updated: 1, unchanged: 0 });
  const s = await anon.getJson(`/api/foods/${f.id}`);
  expect(s.per100g.kcal).toBe(55); expect(s.conversion.gramsPerDl).toBe(70);
  expect((await byFineliId(1)).gramsPerDl).toBe(40);
});
it('counts unchanged foods', async () => {
  await importFineliDataset(ctx.db, ds([food(1)]));
  expect(await importFineliDataset(ctx.db, ds([food(1)]))).toMatchObject({ added: 0, updated: 0, unchanged: 1, retired: 0 });
});
it('retires removed foods; recipes keep working; search hides them; reappearing un-retires', async () => {
  await importFineliDataset(ctx.db, ds([food(1, { nameFi: 'Mustikka' }), food(2)]));
  const f = await byFineliId(1);
  const rec = await recipeWith(f.id);
  expect(await importFineliDataset(ctx.db, ds([food(2)]))).toMatchObject({ retired: 1 });
  expect((await anon.getJson(`/api/recipes/${rec.slug}`)).ingredients[0].food.retired).toBe(true);
  expect(await anon.getJson('/api/foods/search?q=mustikka')).toEqual([]);
  await importFineliDataset(ctx.db, ds([food(1, { nameFi: 'Mustikka' }), food(2)]));
  expect((await byFineliId(1)).retiredAt).toBeNull();
});
it('never touches custom products', async () => {
  const custom = await makeFood(ctx.db, { nameFi: 'Oma', kcal: 7 });
  await importFineliDataset(ctx.db, ds([food(1)]));
  const [row] = await ctx.db.select().from(foods).where(eq(foods.id, custom.id));
  expect(row).toMatchObject({ kcal: 7, retiredAt: null, source: 'custom' });
});
it('creates groups from classes and assigns membership', async () => {
  await importFineliDataset(ctx.db, ds([food(1, { classCode: 'EGG' })]));
  const groups = await anon.getJson('/api/groups') as any[];
  expect(groups.find((g) => g.fineliClass === 'EGG')).toEqual(expect.objectContaining({ name: { en: 'Chicken eggs', fi: 'Kananmunat' }, foodCount: 1 }));
  expect(groups.find((g) => g.fineliClass === 'BERRY')).toEqual(expect.objectContaining({ foodCount: 0 }));
});
it('respects locked group membership', async () => {
  await importFineliDataset(ctx.db, ds([food(1, { classCode: 'EGG' })]));
  const f = await byFineliId(1);
  const mine = await (await c.post('/api/admin/groups', { name: { en: 'Mine' } })).json() as any;
  await c.put(`/api/admin/foods/${f.id}/groups`, { groupIds: [mine.id] });
  await importFineliDataset(ctx.db, ds([food(1, { classCode: 'BERRY' })]));
  expect((await anon.getJson(`/api/foods/${f.id}`)).groupIds).toEqual([mine.id]);
});
it('moves unlocked foods to their new class', async () => {
  await importFineliDataset(ctx.db, ds([food(1, { classCode: 'EGG' })]));
  await importFineliDataset(ctx.db, ds([food(1, { classCode: 'BERRY' })]));
  const f = await byFineliId(1);
  const groups = await anon.getJson('/api/groups') as any[];
  expect((await anon.getJson(`/api/foods/${f.id}`)).groupIds).toEqual([groups.find((g) => g.fineliClass === 'BERRY').id]);
});
it('recalculates affected recipes and counts them', async () => {
  await importFineliDataset(ctx.db, ds([food(1, { kcal: 100 }), food(2)]));
  const rec = await recipeWith((await byFineliId(1)).id);
  const counts = await importFineliDataset(ctx.db, ds([food(1, { kcal: 300 }), food(2)]));
  expect(counts.recipesRecalculated).toBe(1);
  expect((await anon.getJson(`/api/recipes/${rec.slug}`)).nutrition.perServing.kcal).toBe(300);
});
it('a failed sync changes nothing and is recorded, but lastSuccess stays', async () => {
  const ok = await runFineliSync(ctx.db, fixtureZip, 'ok.zip');
  expect(ok).toMatchObject({ status: 'succeeded', fineliVersion: '20.0', counts: { added: 6 } });
  const bad = await runFineliSync(ctx.db, new Uint8Array([1, 2, 3]), 'bad.zip');
  expect(bad.status).toBe('failed');
  expect(bad.error).toMatch(/zip/i);
  const { lastSuccess, history } = await c.getJson('/api/admin/fineli/syncs');
  expect(lastSuccess.sourceFilename).toBe('ok.zip');
  expect(history[0].status).toBe('failed');
  expect(history).toHaveLength(2);
});
it('POST sync requires admin and accepts multipart upload', async () => {
  const form = () => { const fd = new FormData(); fd.set('file', new File([fixtureZip], 'Fineli_Rel20.zip')); return fd; };
  expect((await ctx.app.request('/api/admin/fineli/sync', { method: 'POST', body: form() })).status).toBe(401);
  const cookie = await loginAsAdmin(ctx.app);
  const res = await ctx.app.request('/api/admin/fineli/sync', { method: 'POST', body: form(), headers: { cookie } });
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ status: 'succeeded', sourceFilename: 'Fineli_Rel20.zip', counts: { added: 6 } });
});
it('POST sync without a file is 400', async () => {
  const res = await ctx.app.request('/api/admin/fineli/sync', { method: 'POST', body: new FormData(), headers: { cookie: await loginAsAdmin(ctx.app) } });
  expect(res.status).toBe(400);
});
