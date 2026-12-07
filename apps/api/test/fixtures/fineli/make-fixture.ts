/**
 * Builds test/fixtures/fineli/fineli-fixture.zip from the real Fineli package,
 * keeping the original ISO-8859-1 bytes, ';' delimiter and CRLF line endings.
 * Usage: pnpm tsx test/fixtures/fineli/make-fixture.ts ../../data/Fineli_Rel20.zip
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { unzipSync, zipSync } from 'fflate';

export const FIXTURE_IDS = ['1', '69', '379', '442', '858', '11155', '29', '123'];
const PER_FOOD = ['food.csv', 'foodname_FI.csv', 'foodname_EN.csv', 'component_value.csv', 'foodaddunit.csv'];
const WHOLE = ['foodunit_FI.csv', 'foodunit_EN.csv', 'igclass_FI.csv', 'igclass_EN.csv', 'descript.txt'];

const src = process.argv[2];
if (!src) throw new Error('pass the path to the Fineli zip');
const files = unzipSync(readFileSync(src));
const out: Record<string, Uint8Array> = {};
const latin1 = new TextDecoder('latin1');
for (const name of WHOLE) out[name] = files[name]!;
for (const name of PER_FOOD) {
  const lines = latin1.decode(files[name]!).split('\r\n');
  const kept = [lines[0]!, ...lines.slice(1).filter((l) => FIXTURE_IDS.includes(l.split(';')[0]!))];
  out[name] = Uint8Array.from(kept.join('\r\n') + '\r\n', (ch) => ch.charCodeAt(0));
}
const target = fileURLToPath(new URL('./fineli-fixture.zip', import.meta.url));
writeFileSync(target, zipSync(out));
console.log('wrote', target);
