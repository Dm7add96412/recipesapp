import { it, expect, beforeEach, afterEach } from 'vitest';
import { createTestContext, seedAdmin, loginAsAdmin, makeFood, client, type TestContext } from './helpers';

let ctx: TestContext; let c: ReturnType<typeof client>; let anon: ReturnType<typeof client>;
beforeEach(async () => {
  ctx = await createTestContext(); await seedAdmin(ctx.db);
  c = client(ctx.app, await loginAsAdmin(ctx.app)); anon = client(ctx.app);
});
afterEach(async () => { await ctx.close(); });

it('creates, lists with food counts, renames and deletes groups', async () => {
  const g = await (await c.post('/api/admin/groups', { name: { en: 'Egg', fi: 'Kananmuna' } })).json() as any;
  const f1 = await makeFood(ctx.db); const f2 = await makeFood(ctx.db);
  await c.put(`/api/admin/foods/${f1.id}/groups`, { groupIds: [g.id] });
  await c.put(`/api/admin/foods/${f2.id}/groups`, { groupIds: [g.id] });
  expect(await anon.getJson('/api/groups')).toEqual([{ id: g.id, name: { en: 'Egg', fi: 'Kananmuna' }, fineliClass: null, foodCount: 2 }]);
  expect((await c.put(`/api/admin/groups/${g.id}`, { name: { en: 'Eggs', fi: 'Munat' } })).status).toBe(200);
  expect((await anon.getJson('/api/groups'))[0].name).toEqual({ en: 'Eggs', fi: 'Munat' });
  expect((await c.del(`/api/admin/groups/${g.id}`)).status).toBe(204);
  expect(await anon.getJson('/api/groups')).toEqual([]);
  expect((await anon.getJson(`/api/foods/${f1.id}`)).groupIds).toEqual([]);
});
it('a food can be in several groups', async () => {
  const a = await (await c.post('/api/admin/groups', { name: { en: 'Cottage cheese' } })).json() as any;
  const b = await (await c.post('/api/admin/groups', { name: { en: 'Dairy' } })).json() as any;
  const f = await makeFood(ctx.db);
  await c.put(`/api/admin/foods/${f.id}/groups`, { groupIds: [a.id, b.id] });
  expect((await anon.getJson(`/api/foods/${f.id}`)).groupIds.sort()).toEqual([a.id, b.id].sort());
});
it('rejects a group without a name', async () => {
  expect((await c.post('/api/admin/groups', { name: { en: ' ' } })).status).toBe(400);
});
