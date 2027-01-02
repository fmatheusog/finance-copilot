/** The public demo: the same files and the same folder as on GitHub Pages. */
import { DEMO } from '../addresses.ts'
import {
  expect,
  expectAccessible,
  expectNoSideScroll,
  firstNumber,
  openSample,
  test,
} from './testing.ts'

test('says that it is a demo, and who wrote the answer on screen', async ({ page }) => {
  await openSample(page)
  await expect(page.getByText(/Recorded demo\./)).toBeVisible()
  await expect(page.getByText(/This one: gemini-.*202\d/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Want to ask your own question?' })).toBeVisible()
  await expect(page.getByLabel('Your question')).toHaveCount(0)
})

// There is no server behind GitHub Pages, and no request can depend on another site.
test('works with nothing but its own files', async ({ page }) => {
  const others: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith(DEMO.url)) others.push(request.url())
  })
  await openSample(page)
  await firstNumber(page).click()
  await expect(page.getByRole('button', { name: 'Back to the text' })).toBeVisible()
  expect(others).toEqual([])
})

test('has samples in both languages and for each store', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /Português/ }).click()
  for (const store of ['Aurora', 'Boreal', 'Cedro']) {
    await page.getByRole('radio', { name: store }).check({ force: true })
    await expect(
      page.getByRole('region', { name: 'Perguntas de exemplo' }).getByRole('button'),
    ).not.toHaveCount(0)
  }
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no accessibility problem in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await openSample(page)
    await expectAccessible(page)
  })
}

test('fits in 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await openSample(page)
  await expectNoSideScroll(page)
})
