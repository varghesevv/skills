import { defineConfig } from '@playwright/test'

// The full-stack end-to-end test: a real API and database, started by scripts/e2e-stack.sh,
// which also sets E2E_BASE_URL. Unlike playwright.config.ts, nothing here is mocked.
export default defineConfig({
  testDir: './e2e-stack',
  timeout: 120_000,
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:55173',
    browserName: 'chromium',
    trace: 'off',
  },
  reporter: 'list',
})
