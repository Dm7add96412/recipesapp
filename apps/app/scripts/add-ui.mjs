#!/usr/bin/env node
// Adds React Native Reusables (shadcn for React Native) components to src/components/ui.
// Usage: node scripts/add-ui.mjs [--force] <name...>   e.g. node scripts/add-ui.mjs button popover
//
// Why not their CLI: it runs `npx expo install`, and npx can't run project-local tools on this
// machine (npm 11's .cmd shims resolve their own folder to the current directory). This fetches the
// same registry files the CLI would, writes them, and prints the packages to install with
// `pnpm exec expo install`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REGISTRY = 'https://reactnativereusables.com/r/nativewind/';
const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'components', 'ui');
const args = process.argv.slice(2);
const force = args.includes('--force');
const queue = args.filter((a) => a !== '--force');
if (!queue.length) { console.error('Usage: node scripts/add-ui.mjs [--force] <name...>'); process.exit(1); }

const seen = new Set();
const deps = new Set();
fs.mkdirSync(outDir, { recursive: true });

while (queue.length) {
  const name = queue.shift();
  if (seen.has(name)) continue;
  seen.add(name);
  const res = await fetch(REGISTRY + name + '.json');
  if (!res.ok) { console.error(`${name}: not in the registry (HTTP ${res.status})`); process.exitCode = 1; continue; }
  const item = await res.json();
  for (const d of item.dependencies ?? []) deps.add(d);
  for (const url of item.registryDependencies ?? []) queue.push(path.basename(url, '.json'));
  for (const file of item.files ?? []) {
    const out = path.join(outDir, path.basename(file.target || file.path));
    if (fs.existsSync(out) && !force) { console.log(`skip  ${path.relative(process.cwd(), out)} (exists; --force to overwrite)`); continue; }
    const content = file.content
      .replaceAll('@/registry/nativewind/components/ui/', '@/components/ui/')
      .replaceAll('@/registry/nativewind/lib/', '@/lib/');
    fs.writeFileSync(out, content);
    console.log(`wrote ${path.relative(process.cwd(), out)}`);
  }
}
if (deps.size) console.log(`\nInstall: pnpm exec expo install ${[...deps].join(' ')}`);
