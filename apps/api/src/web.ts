import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';

/**
 * Serves the exported web app (apps/app/dist) on the API's origin: built files as-is,
 * any other non-/api GET falls back to index.html so client-side routes load.
 */
export function mountWebDist(app: Hono, distDir: string): void {
  const root = relative(process.cwd(), distDir) || '.';
  const indexHtml = () => readFileSync(join(distDir, 'index.html'), 'utf8');
  const noCache = new Set(['/sw.js', '/index.html', '/']);

  app.use('*', async (c, next) => {
    if (c.req.path.startsWith('/api')) return next();
    await next();
    if (noCache.has(c.req.path)) c.header('cache-control', 'no-cache');
  });
  app.get('*', async (c, next) => (c.req.path.startsWith('/api') ? next() : serveStatic({ root })(c, next)));
  app.get('*', (c) => {
    if (c.req.path.startsWith('/api')) return c.json({ error: 'not_found' }, 404);
    c.header('cache-control', 'no-cache');
    return c.html(indexHtml());
  });
}
