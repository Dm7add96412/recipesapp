import { defineConfig, devices } from '@playwright/test';
import { config } from 'dotenv';

config({ path: '.env' });
const PORT = 3101; // separate from the dev/preview port so a running `pnpm preview` doesn't get reused

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  globalSetup: './e2e/global-setup.ts',
  use: { baseURL: `http://localhost:${PORT}`, ...devices['Pixel 7'], serviceWorkers: 'allow' },
  webServer: {
    // Build the web app, then serve app + API on one origin against the TEST database.
    command: 'pnpm --filter @recipes/app build:web && pnpm --filter @recipes/api serve:web',
    url: `http://localhost:${PORT}/api/health`,
    timeout: 400_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
      API_PORT: String(PORT),
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
    },
  },
});
