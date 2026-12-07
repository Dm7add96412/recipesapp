import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createDb } from './db/client';
import { createApp } from "./app";
import { createAuth, authOptionsFromEnv } from "./auth";

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
const { db } = createDb(process.env.DATABASE_URL!);
const app = createApp({ db, auth: createAuth(db, authOptionsFromEnv()) });
const port = Number(process.env.API_PORT ?? 3001);
serve({ fetch: app.fetch, port }, () => console.log(`API listening on http://localhost:${port}`));
