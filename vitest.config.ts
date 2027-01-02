import { defineConfig } from 'vitest/config'

/**
 * Tests are split by what they need to run. `unit` tests need nothing and give quick
 * feedback. `db` tests, in files ending with `.db.test.ts`, need the PostgreSQL
 * container from `compose.yaml`. `eval` tests, ending with `.eval.test.ts`, also need the
 * dataset, loaded by `pnpm db:seed`. `web` tests run in a simulated browser and have their
 * own config.
 */
export default defineConfig({
  test: {
    projects: [
      './apps/web',
      {
        test: {
          name: 'unit',
          include: ['{apps,packages}/*/src/**/*.test.ts', 'db/src/**/*.test.ts'],
          exclude: ['apps/web/**', '**/*.{db,eval}.test.ts', '**/node_modules/**'],
        },
      },
      {
        test: {
          name: 'db',
          include: ['{apps,packages}/*/src/**/*.db.test.ts', 'db/src/**/*.db.test.ts'],
          globalSetup: './db/src/testing/global-setup.ts',
        },
      },
      {
        test: {
          name: 'eval',
          include: ['packages/evals/src/**/*.eval.test.ts'],
        },
      },
    ],
  },
})
