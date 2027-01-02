/** What the browser tests share. */
import AxeBuilder from '@axe-core/playwright'
import { test as base, expect, type Page } from '@playwright/test'

interface Options {
  /** Problems that a test causes on purpose. Everything else in the console fails it. */
  expectedProblems: RegExp | null
}

/**
 * Every test also fails if the page writes an error in the console. It catches what nobody
 * sees on the screen, such as a file that the security policy blocked.
 */
export const test = base.extend<Options & { noProblems: undefined }>({
  expectedProblems: [null, { option: true }],
  noProblems: [
    async ({ page, expectedProblems }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(String(error)))
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text())
      })
      await use(undefined)
      expect(problems.filter((problem) => !expectedProblems?.test(problem))).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

/** A sample of the first store, which opens by default. */
export const SAMPLE = 'What was our gross revenue in May 2026?'

/** Opens the page and waits until the samples can be chosen. */
export async function open(page: Page, url = './'): Promise<void> {
  await page.goto(url)
  await expect(page.getByRole('button', { name: SAMPLE })).toBeVisible()
}

/** Opens the page with the complete answer of a sample. */
export async function openSample(page: Page, question = SAMPLE): Promise<void> {
  await open(page)
  await page.getByRole('button', { name: question }).click()
  await expect(page.getByText('Numbers checked.')).toBeVisible()
}

/** The first number of the text, which links to its query. */
export const firstNumber = (page: Page) => page.getByRole('link', { name: /see the query/ }).first()

/**
 * Looks for the problems of WCAG 2.2 AA that a tool can find, in the whole page. The manual
 * review covers what it cannot (docs/accessibility.md).
 */
export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  // The message of a failure needs the rule and the place, and not the whole report.
  expect(
    violations.map(({ id, nodes }) => ({ id, places: nodes.map(({ target }) => target) })),
  ).toEqual([])
}

/** Fails if the page is wider than the window, which would need scrolling to the side. */
export async function expectNoSideScroll(page: Page): Promise<void> {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(extra).toBe(0)
}
