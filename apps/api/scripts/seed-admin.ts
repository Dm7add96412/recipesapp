import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createDb } from '../src/db/client';
import { ensureAdmin } from '../src/seed';

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (!email || !password) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first.');
  process.exit(1);
}
const { db, close } = createDb(process.env.DATABASE_URL!);
const result = await ensureAdmin(db, email, password);
console.log(result === 'created' ? `Admin ${email} created.` : `Admin ${email} already exists.`);
await close();
