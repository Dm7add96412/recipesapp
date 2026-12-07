import { it, expect, beforeAll, afterAll } from 'vitest';
import { createTestContext, seedAdmin, loginAsAdmin, type TestContext } from './helpers';

let ctx: TestContext;
beforeAll(async () => { ctx = await createTestContext(); });
afterAll(async () => { await ctx.close(); });

it('rejects sign-up in the running app', async () => {
  const res = await ctx.app.request('/api/auth/sign-up/email', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8081' },
    body: JSON.stringify({ email: 'x@example.com', password: 'longpassword1', name: 'x' }),
  });
  expect(res.status).toBeGreaterThanOrEqual(400);
});
it('admin routes need a session', async () => {
  expect((await ctx.app.request('/api/admin/ping')).status).toBe(401);
});
it('rejects a wrong password', async () => {
  const { email } = await seedAdmin(ctx.db);
  const res = await ctx.app.request('/api/auth/sign-in/email', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8081' },
    body: JSON.stringify({ email, password: 'wrong-password' }),
  });
  expect(res.status).toBe(401);
});
it('seeded admin can log in and reach admin routes', async () => {
  await seedAdmin(ctx.db);
  const cookie = await loginAsAdmin(ctx.app);
  const res = await ctx.app.request('/api/admin/ping', { headers: { cookie } });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
});
