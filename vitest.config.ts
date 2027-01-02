import { defineConfig } from 'vitest/config'

/**
 * Tests are split by what they need to run. `unit` tests need nothing and give
 * quick feedback. Tests that need a real database will have their own project.
 */
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['{apps,packages}/*/src/**/*.test.ts'],
        },
      },
    ],
  },
})
