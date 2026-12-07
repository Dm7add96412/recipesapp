import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'drizzle-orm';
import { createTestContext, type TestContext } from './helpers';

let ctx: TestContext;
beforeAll(async () => { ctx = await createTestContext(); });
afterAll(async () => { await ctx.close(); });

describe('scaffold', () => {
  it('GET /api/health', async () => {
    const res = await ctx.app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
  it('f_unaccent makes ä/ö searchable', async () => {
    const rows = await ctx.db.execute(sql`select f_unaccent(lower('Jäätelö')) as v`);
    expect(rows[0]!.v).toBe('jaatelo');
  });
  it('unknown routes under /api are 404 JSON', async () => {
    const res = await ctx.app.request('/api/nope');
    expect(res.status).toBe(404);
  });
});
