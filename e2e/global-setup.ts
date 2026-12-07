import { execSync } from 'node:child_process';

export default function globalSetup() {
  execSync('pnpm --filter @recipes/api e2e:setup', { stdio: 'inherit' });
}
