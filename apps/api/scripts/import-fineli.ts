import { config } from 'dotenv';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from '../src/db/client';
import { runFineliSync } from '../src/fineli/importer';

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });
const path = process.argv[2];
if (!path) { console.error('Usage: pnpm --filter @recipes/api import:fineli <path-to-zip>'); process.exit(1); }
const { db, close } = createDb(process.env.DATABASE_URL!);
const started = Date.now();
const rec = await runFineliSync(db, new Uint8Array(readFileSync(path)), basename(path));
console.log(rec.status === 'succeeded'
  ? `Fineli ${rec.fineliVersion ?? ''} imported in ${((Date.now() - started) / 1000).toFixed(1)}s: ${JSON.stringify(rec.counts)}`
  : `Sync failed: ${rec.error}`);
await close();
process.exit(rec.status === 'succeeded' ? 0 : 1);
