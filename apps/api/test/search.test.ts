import { it, expect, beforeAll, afterAll } from 'vitest';
import { createTestContext, makeFood, client, type TestContext } from './helpers';

let ctx: TestContext; let anon: ReturnType<typeof client>;
beforeAll(async () => {
  ctx = await createTestContext(); anon = client(ctx.app);
  const fineli = (nameFi: string, nameEn: string | null, extra = {}) => makeFood(ctx.db, { source: 'fineli', nameFi, nameEn, ...extra });
  let id = 1;
  await fineli('Mustikka, tuore', 'Blueberry, fresh', { fineliId: id++ });
  await fineli('Mustikkakeitto', 'Blueberry soup', { fineliId: id++ });
  await fineli('Jäätelö, vanilja', 'Ice cream, vanilla', { fineliId: id++ });
  await fineli('Kananmuna, keitetty', 'Egg, boiled', { fineliId: id++ });
  await fineli('Mustikka, vanha', null, { fineliId: id++, retiredAt: new Date() });
  await fineli('(ARC) suolarinkeli, kova', '(ARC)pretzel, hard', { fineliId: id++ });
  await fineli('Ruokasuola, jodioitu', 'Salt, iodised', { fineliId: id++ });
  await fineli('Jauho, vehnäjauho, puolikarkea', 'Wheat flour', { fineliId: id++ });
  await fineli('Papu, härkäpapu, keitetty, lisätty suola', 'Broad bean, boiled, salted', { fineliId: id++ });
  await fineli('Munakoiso', 'Eggplant', { fineliId: id++ });
  await fineli('Kinder yllätysmuna', 'Kinder surprise egg', { fineliId: id++ });
  await makeFood(ctx.db, { source: 'custom', nameFi: 'Mustikkasiirappi 0%', nameEn: null });
});
afterAll(async () => { await ctx.close(); });

const search = async (q: string) => (await anon.getJson(`/api/foods/search?q=${encodeURIComponent(q)}`)) as any[];

it('ranks prefix matches first and boosts custom products', async () => {
  const names = (await search('musti')).map((f) => f.name.fi);
  expect(names.slice(0, 3)).toEqual(['Mustikkasiirappi 0%', 'Mustikka, tuore', 'Mustikkakeitto']);
  expect(names).not.toContain('Mustikka, vanha');
});
it('ignores ä/ö in queries', async () => { expect((await search('jaatelo'))[0].name.fi).toBe('Jäätelö, vanilja'); });
it('finds by English name and by later word', async () => {
  const egg = await search('egg');
  expect(egg[0].name.fi).toBe('Kananmuna, keitetty');
  expect(egg[0].matchKind).toBe('prefix');
  const boiled = await search('keitetty');
  expect(boiled).toContainEqual(expect.objectContaining({ name: expect.objectContaining({ fi: 'Kananmuna, keitetty' }), matchKind: 'word' }));
});
it('tolerates a typo', async () => {
  const r = await search('mustika');
  expect(r.length).toBeGreaterThan(0);
  expect(r[0].name.fi).toMatch(/^Mustikka/);
});
it('treats LIKE wildcards in the query literally', async () => {
  expect(await search('%%')).toEqual([]);
});
it('rejects one-character queries', async () => {
  expect((await anon.get('/api/foods/search?q=m')).status).toBe(400);
  expect((await anon.get('/api/foods/search?q=%20m%20')).status).toBe(400);
});
it('matches a later word when the query has ä/ö', async () => {
  const r = await search('vehnäjauho');
  expect(r[0]).toMatchObject({ name: { fi: 'Jauho, vehnäjauho, puolikarkea' }, matchKind: 'word' });
});
it('treats the end of a compound word as a word match, ahead of a word that only starts with the query', async () => {
  const r = await search('suola');
  expect(r.map((f) => [f.name.fi, f.matchKind]).slice(0, 3)).toEqual([
    ['Ruokasuola, jodioitu', 'word'],
    ['Papu, härkäpapu, keitetty, lisätty suola', 'word'],
    ['(ARC) suolarinkeli, kova', 'partial'],
  ]);
});
it('calls a word that only starts with the query a partial match', async () => {
  expect((await search('vehnä'))[0]).toMatchObject({ name: { fi: 'Jauho, vehnäjauho, puolikarkea' }, matchKind: 'partial' });
});
it('ranks the word match that comes earliest in the name first', async () => {
  expect((await search('muna'))[0].name.fi).toBe('Kananmuna, keitetty');
});
it('calls a name that starts with the query but continues the word a partial match', async () => {
  const r = await search('muna');
  expect(r.find((f) => f.name.fi === 'Munakoiso').matchKind).toBe('partial');
});
