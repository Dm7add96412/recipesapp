import { it, expect, beforeAll, afterAll } from 'vitest';
import { createTestContext, seedAdmin, loginAsAdmin, makeFood, client, type TestContext } from './helpers';

let ctx: TestContext; let c: ReturnType<typeof client>;
beforeAll(async () => {
  ctx = await createTestContext(); await seedAdmin(ctx.db); c = client(ctx.app, await loginAsAdmin(ctx.app));
  await makeFood(ctx.db, { source: 'fineli', fineliId: 1, nameFi: 'Raejuusto', nameEn: 'Cottage cheese' });
  await makeFood(ctx.db, { source: 'fineli', fineliId: 2, nameFi: 'Kananmuna, keitetty', nameEn: 'Egg, boiled' });
  await makeFood(ctx.db, { source: 'fineli', fineliId: 3, nameFi: '(ARC) suolarinkeli, kova', nameEn: '(ARC)pretzel, hard' });
  await makeFood(ctx.db, { source: 'fineli', fineliId: 4, nameFi: 'Ruokasuola, jodioitu', nameEn: 'Salt, iodised' });
  await makeFood(ctx.db, { source: 'fineli', fineliId: 5, nameFi: 'Jauho, vehnäjauho, puolikarkea', nameEn: 'Wheat flour' });
  await makeFood(ctx.db, { source: 'custom', nameFi: 'Kevyempi pizzajuustoraaste 17 %', nameEn: 'Lighter pizza cheese, grated 17%' });
});
afterAll(async () => { await ctx.close(); });

it('matches names in order with confidence', async () => {
  const res = await c.post('/api/admin/import/match', { names: ['raejuusto', 'muna', 'unicorn dust', 'x'] });
  expect(res.status).toBe(200);
  const { matches } = await res.json() as any;
  expect(matches.map((m: any) => m.name)).toEqual(['raejuusto', 'muna', 'unicorn dust', 'x']);
  expect(matches[0]).toMatchObject({ confident: true, best: { name: { fi: 'Raejuusto' } } });
  expect(matches[1]).toMatchObject({ confident: true, best: { name: { fi: 'Kananmuna, keitetty' } } });
  expect(matches[2]).toMatchObject({ best: null, confident: false, alternatives: [] });
  expect(matches[3]).toMatchObject({ best: null, confident: false });
});
it('validates the body and needs admin', async () => {
  expect((await c.post('/api/admin/import/match', { names: [] })).status).toBe(400);
  expect((await client(ctx.app).post('/api/admin/import/match', { names: ['a'] })).status).toBe(401);
});

it('fills in whole-word and compound-ending matches, and only suggests the rest', async () => {
  const res = await c.post('/api/admin/import/match', { names: ['suola', 'vehnäjauho', 'juustoraaste', 'pizzajuusto', 'juustokumina'] });
  const { matches } = await res.json() as any;
  expect(matches[0]).toMatchObject({ confident: true, best: { name: { fi: 'Ruokasuola, jodioitu' } } });
  expect(matches[1]).toMatchObject({ confident: true, best: { name: { fi: 'Jauho, vehnäjauho, puolikarkea' } } });
  expect(matches[2]).toMatchObject({ confident: true, best: { name: { fi: 'Kevyempi pizzajuustoraaste 17 %' } } });
  expect(matches[3]).toMatchObject({ confident: false, best: { name: { fi: 'Kevyempi pizzajuustoraaste 17 %' } } });
  expect(matches[4].confident).toBe(false);
});
