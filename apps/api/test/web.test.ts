import { it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDb } from '../src/db/client';
import { createApp } from '../src/app';
import { createAuth, authOptionsFromEnv } from '../src/auth';
import { mountWebDist } from '../src/web';
import { resetDb, seedAdmin, ADMIN } from './helpers';

const dist = mkdtempSync(join(tmpdir(), 'web-dist-'));
mkdirSync(join(dist, '_expo'));
writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Recipes</title>');
writeFileSync(join(dist, '_expo', 'app.js'), 'console.log(1)');
writeFileSync(join(dist, 'sw.js'), 'self.x=1');

const { db, close } = createDb(process.env.TEST_DATABASE_URL!);
const app = createApp({ db, auth: createAuth(db, { ...authOptionsFromEnv(false), trustedOrigins: ['http://192.168.1.20:3001'] }) });
mountWebDist(app, dist);

beforeAll(async () => { await resetDb(db); await seedAdmin(db); });
afterAll(async () => { await close(); });

it('serves built files and falls back to index.html for app routes', async () => {
  const js = await app.request('/_expo/app.js');
  expect(js.status).toBe(200);
  expect(await js.text()).toBe('console.log(1)');
  const page = await app.request('/recipes/berry-quark');
  expect(page.status).toBe(200);
  expect(page.headers.get('content-type')).toMatch(/text\/html/);
  expect(await page.text()).toContain('<title>Recipes</title>');
});
it('the service worker and index.html are never cached by the browser', async () => {
  expect((await app.request('/sw.js')).headers.get('cache-control')).toBe('no-cache');
  expect((await app.request('/admin')).headers.get('cache-control')).toBe('no-cache');
});
it('unknown /api paths stay JSON 404s', async () => {
  const res = await app.request('/api/nope');
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: 'not_found' });
});
it('cookie-bearing auth requests are accepted from an extra trusted origin and rejected from others', async () => {
  // Better Auth checks the origin of requests that carry cookies (its CSRF guard).
  const signIn = (origin: string) => app.request('/api/auth/sign-in/email', {
    method: 'POST', headers: { 'content-type': 'application/json', origin, cookie: 'x=1' }, body: JSON.stringify(ADMIN),
  });
  expect((await signIn('http://192.168.1.20:3001')).status).toBe(200);
  expect((await signIn('http://evil.example')).status).toBe(403);
});
