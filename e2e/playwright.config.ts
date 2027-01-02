/**
 * Tests of the main flows in a real browser.
 *
 * - `system`: the built page, the API and PostgreSQL with the dataset. Only the model is
 *   replaced, by a script.
 * - `demo`: the static files that are published on GitHub Pages.
 *
 * They need `pnpm db:up`, `pnpm db:migrate`, `pnpm db:seed` and both builds of the page.
 */
import { defineConfig, devices } from '@playwright/test'
import { DEMO, SYSTEM } from './addresses.ts'

const ci = Boolean(process.env.CI)

export default defineConfig({
  testDir: './src',
  fullyParallel: true,
  // `test.only` is useful on the developer's machine, and would hide the other tests in CI.
  forbidOnly: ci,
  // There are no retries: a test that fails only sometimes is a problem to find.
  retries: 0,
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    // Steps, screenshots and requests of each failure, to understand it without repeating.
    trace: 'retain-on-failure',
    locale: 'en-US',
    // Everything is on this machine, so a longer wait only delays the report of a failure.
    actionTimeout: 5_000,
  },
  projects: [
    {
      name: 'system',
      testMatch: 'system.spec.ts',
      use: { baseURL: SYSTEM.url },
      webServer: {
        command: 'node src/start-system.ts',
        url: `${SYSTEM.url}/api/v1/health`,
        reuseExistingServer: false,
      },
    },
    {
      name: 'demo',
      testMatch: 'demo.spec.ts',
      use: { baseURL: DEMO.url },
      webServer: {
        command: `pnpm --filter @finance-copilot/web exec vite preview --mode demo --port ${DEMO.port} --strictPort`,
        url: DEMO.url,
        reuseExistingServer: false,
      },
    },
  ],
})
