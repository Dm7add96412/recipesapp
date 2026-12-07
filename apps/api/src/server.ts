import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createDb } from './db/client';
import { createApp } from "./app";
import { createAuth, authOptionsFromEnv } from "./auth";
import { mountWebDist } from "./web";

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
const port = Number(process.env.API_PORT ?? 3001);
const serveWeb = !!process.env.SERVE_WEB_DIST || process.argv.includes('--web');
const authOptions = authOptionsFromEnv();
// In preview the app is served from this server, so its own origin must be able to sign in.
if (serveWeb) authOptions.trustedOrigins = [...(authOptions.trustedOrigins ?? []), `http://localhost:${port}`];
const { db } = createDb(process.env.DATABASE_URL!);
const app = createApp({ db, auth: createAuth(db, authOptions) });
if (serveWeb) mountWebDist(app, fileURLToPath(new URL('../../app/dist', import.meta.url)));
serve({ fetch: app.fetch, port }, () => console.log(`API listening on http://localhost:${port}`));
