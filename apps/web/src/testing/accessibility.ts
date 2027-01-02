import axe from 'axe-core'
import { expect } from 'vitest'

/**
 * Fails if axe finds an accessibility problem in the page.
 *
 * Contrast is not checked here because the simulated browser does not calculate colors. The
 * pairs of colors are measured in docs/design.md.
 */
export async function expectNoAccessibilityProblems(): Promise<void> {
  const { violations } = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false } },
  })
  const problems = violations.map(
    ({ id, help, nodes }) => `${id}: ${help}\n${nodes.map((node) => node.html).join('\n')}`,
  )
  expect(problems).toEqual([])
}
