// Prepares the TEST database for the Playwright golden path: migrate, wipe, seed the admin,
// import the small Fineli fixture. Never touches DATABASE_URL.
import { config } from 'dotenv';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { runMigrations } from '../src/db/migrate';
import { createDb } from '../src/db/client';
import { ensureAdmin } from '../src/seed';
import { runFineliSync } from '../src/fineli/importer';

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
export const E2E_ADMIN = { email: 'admin@example.com', password: 'correct-horse-battery' };

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL is not set');
await runMigrations(url);
const { db, close } = createDb(url);
await db.execute(sql`truncate recipe_steps, recipe_ingredients, recipes, food_groups, ingredient_groups, foods, fineli_syncs restart identity cascade`);
await db.execute(sql`truncate session, account, verification, "user" cascade`);
await ensureAdmin(db, E2E_ADMIN.email, E2E_ADMIN.password);
const zip = readFileSync(fileURLToPath(new URL('../test/fixtures/fineli/fineli-fixture.zip', import.meta.url)));
const rec = await runFineliSync(db, new Uint8Array(zip), 'fineli-fixture.zip');
if (rec.status !== 'succeeded') throw new Error(`fixture import failed: ${rec.error}`);
await close();
console.log('e2e database ready');
