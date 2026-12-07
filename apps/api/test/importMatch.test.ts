import { it, expect, beforeAll, afterAll } from 'vitest';
import { createTestContext, seedAdmin, loginAsAdmin, makeFood, client, type TestContext } from './helpers';

let ctx: TestContext; let c: ReturnType<typeof client>;
beforeAll(async () => {
  ctx = await createTestContext(); await seedAdmin(ctx.db); c = client(ctx.app, await loginAsAdmin(ctx.app));
  await makeFood(ctx.db, { source: 'fineli', fineliId: 1, nameFi: 'Raejuusto', nameEn: 'Cottage cheese' });
  await makeFood(ctx.db, { source: 'fineli', fineliId: 2, nameFi: 'Kananmuna, keitetty', nameEn: 'Egg, boiled' });
});
afterAll(async () => { await ctx.close(); });

it('matches names in order with confidence', async () => {
  const res = await c.post('/api/admin/import/match', { names: ['raejuusto', 'muna', 'unicorn dust', 'x'] });
  expect(res.status).toBe(200);
  const { matches } = await res.json() as any;
  expect(matches.map((m: any) => m.name)).toEqual(['raejuusto', 'muna', 'unicorn dust', 'x']);
  expect(matches[0]).toMatchObject({ confident: true, best: { name: { fi: 'Raejuusto' } } });
  expect(matches[1].confident).toBe(false);
  expect(matches[1].best.name.fi).toBe('Kananmuna, keitetty');
  expect(matches[2]).toMatchObject({ best: null, confident: false, alternatives: [] });
  expect(matches[3]).toMatchObject({ best: null, confident: false });
});
it('validates the body and needs admin', async () => {
  expect((await c.post('/api/admin/import/match', { names: [] })).status).toBe(400);
  expect((await client(ctx.app).post('/api/admin/import/match', { names: ['a'] })).status).toBe(401);
});
