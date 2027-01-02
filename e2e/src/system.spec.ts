/** The whole system: the built page, the API and the database, with a scripted model. */
import type { Page } from '@playwright/test'
import { SYSTEM_WITHOUT_MODEL } from '../addresses.ts'
import { MARKUP, QUESTIONS } from './scripted-model.ts'
import {
  expect,
  expectAccessible,
  expectNoSideScroll,
  firstNumber,
  open,
  openSample,
  SAMPLE,
  test,
} from './testing.ts'

async function ask(page: Page, question: string): Promise<void> {
  await page.getByLabel('Your question').fill(question)
  await page.getByRole('button', { name: 'Ask' }).click()
  await expect(page.getByRole('heading', { name: question })).toBeFocused()
}

/** Uses an approved grouped comparison, so the chart and query both have multiple rows. */
async function openComparison(page: Page): Promise<void> {
  await page.getByRole('radio', { name: 'Boreal' }).check({ force: true })
  await page
    .getByRole('button', { name: 'How did net revenue in the third quarter of 2026 compare' })
    .click()
  await expect(page.getByText('Numbers checked.')).toBeVisible()
}

test.describe('questions', () => {
  // The promise of the product: every number leads to the query that produced it.
  test('a sample shows its answer, and a number leads to its query and back', async ({ page }) => {
    await openSample(page)
    await expect(page.getByText(/^Aurora .*Recorded on/)).toBeVisible()

    const number = firstNumber(page)
    await number.click()
    const result = page.getByRole('region', { name: /Gross revenue/ })
    await expect(result.getByRole('tab', { name: 'Query' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(result.getByText('select', { exact: false }).first()).toBeVisible()
    await expect(result.getByText('$1 =', { exact: false })).toBeVisible()

    await page.getByRole('button', { name: 'Back to the text' }).click()
    await expect(number).toBeFocused()
  })

  test('a free question is answered by the live model', async ({ page }) => {
    await open(page)
    await ask(page, QUESTIONS.revenue)
    await expect(page.getByText('Answered now by scripted-model')).toBeVisible()
    await expect(page.getByText(/^You sold/)).toBeVisible()
    await expect(firstNumber(page)).toBeVisible()
  })

  test('a question outside the catalog is declined, with what can be asked', async ({ page }) => {
    await open(page)
    await ask(page, QUESTIONS.forecast)
    await expect(page.getByRole('heading', { name: 'This data cannot answer that' })).toBeVisible()
    await expect(page.getByText('You can ask about')).toBeVisible()
  })

  test('HTML and links of the model are only text', async ({ page }) => {
    await open(page)
    await ask(page, QUESTIONS.markup)
    const answer = page.getByRole('article')
    await expect(answer).toContainText(`${MARKUP} [link](https://attacker.example)`)
    await expect(answer.locator('img, a[href*="attacker"]')).toHaveCount(0)
  })

  // The same question and the same script: only the store of the session is different.
  test('each store answers with its own numbers', async ({ page }) => {
    const answers = new Set<string>()
    await open(page)
    for (const store of ['Aurora', 'Boreal', 'Cedro']) {
      await page.getByRole('radio', { name: store }).check({ force: true })
      await ask(page, QUESTIONS.revenue)
      await expect(page.getByText('Numbers checked.')).toBeVisible()
      answers.add(await firstNumber(page).innerText())
    }
    expect(answers.size).toBe(3)
  })
})

test.describe('when something fails', () => {
  test('the end of the free quota is explained, and the samples still work', async ({ page }) => {
    await open(page)
    await ask(page, QUESTIONS.overQuota)
    await expect(page.getByRole('article')).toContainText('The free quota of the model is over')
    await page.getByRole('button', { name: SAMPLE }).click()
    await expect(page.getByText('Numbers checked.')).toBeVisible()
  })

  test('without a model, the samples work and the page says why', async ({ page }) => {
    await open(page, SYSTEM_WITHOUT_MODEL.url)
    await expect(page.getByRole('heading', { name: 'Free questions are off' })).toBeVisible()
    await expect(page.getByLabel('Your question')).toHaveCount(0)
    await page.getByRole('button', { name: SAMPLE }).click()
    await expect(page.getByText('Numbers checked.')).toBeVisible()
  })

  test.describe(() => {
    test.use({ expectedProblems: /Failed to load resource/ })

    test('the page recovers when the API comes back', async ({ page }) => {
      await page.route('**/api/**', (route) => route.abort())
      await page.goto('/')
      const retry = page.getByRole('button', { name: 'Try again' })
      await expect(retry).toBeVisible()
      await expectAccessible(page)
      await page.unroute('**/api/**')
      await retry.click()
      await expect(page.getByRole('button', { name: SAMPLE })).toBeVisible()
    })
  })
})

// No mouse at all: from the top of the page to the query of a number and back.
test('everything works with the keyboard', async ({ page }) => {
  await open(page)
  const tabTo = async (name: string | RegExp, role: 'button' | 'link' | 'radio') => {
    const target = page.getByRole(role, { name }).first()
    for (let presses = 0; presses < 40; presses++) {
      if (await target.evaluate((element) => element === document.activeElement)) return
      await page.keyboard.press('Tab')
    }
    throw new Error(`Tab does not reach ${name}`)
  }

  await tabTo('Aurora', 'radio')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Boreal' })).toBeChecked()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('button', { name: SAMPLE })).toBeVisible()

  await tabTo(SAMPLE, 'button')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: SAMPLE })).toBeFocused()
  await expect(page.getByText('Numbers checked.')).toBeVisible()

  await tabTo(/see the query/, 'link')
  await page.keyboard.press('Enter')
  await tabTo('Back to the text', 'button')
  await page.keyboard.press('Enter')
  await expect(firstNumber(page)).toBeFocused()
})

test('the language and the theme are remembered', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /Português/ }).click()
  await page.getByRole('button', { name: 'Mudar para o tema escuro' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
  await expect(page.getByRole('button', { name: 'Mudar para o tema claro' })).toBeVisible()
  await expect(page.getByLabel('Sua pergunta')).toBeVisible()
})

test.describe('accessibility', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`no problem is found in the ${colorScheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await open(page)
      await expectAccessible(page)
      await openComparison(page)
      await expectAccessible(page)
      await firstNumber(page).click()
      await expectAccessible(page)
    })
  }

  // The width of a page of 1280 px with a zoom of 400%, as WCAG 1.4.10 asks.
  test('the page fits in 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page)
    await openComparison(page)
    await expectNoSideScroll(page)
    await firstNumber(page).click()
    await expectNoSideScroll(page)
  })

  test('chart bars and the date fit with forced colors and enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 750 })
    await page.emulateMedia({ forcedColors: 'active' })
    await open(page)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    await expectNoSideScroll(page)
    const date = page.locator('time').first()
    const bounds = await date.evaluate((element) => element.getBoundingClientRect().right)
    expect(bounds).toBeLessThanOrEqual(360)

    await openComparison(page)
    const bars = page.locator('li .chart-current[aria-hidden="true"]')
    await expect(bars.first()).toBeVisible()
    const colors = await bars.first().evaluate((element) => ({
      adjustment: getComputedStyle(element).forcedColorAdjust,
      background: getComputedStyle(element).backgroundColor,
    }))
    expect(colors.adjustment).toBe('none')
    expect(colors.background).not.toBe('rgba(0, 0, 0, 0)')
    await expectNoSideScroll(page)
  })
})
