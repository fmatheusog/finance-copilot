/** What the visitor does with an answer: read the charts, and check the numbers. */
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from './app.tsx'
import { expectNoAccessibilityProblems } from './testing/accessibility.ts'
import { createFakeSource } from './testing/fake-source.ts'
import { eventsOf } from './testing/synthetic-answers.ts'

/** Opens the page with a complete answer. */
async function openAnswer(id: string) {
  const { source, send } = createFakeSource({ kind: 'recorded' })
  const user = userEvent.setup()
  render(<App source={source} />)
  await user.click(await screen.findByRole('button', { name: /Which payment methods/ }))
  await act(async () => send(...eventsOf(id)))
  return user
}

/**
 * The tests have no styles, so both forms of a comparison table would be there at once. This
 * hides one of them, as the browser does.
 */
function displayTable(form: 'wide' | 'narrow') {
  const hidden = form === 'wide' ? '.\\@md\\:hidden' : '.hidden'
  render(<style>{`${hidden} { display: none }`}</style>)
}

const result = (name: RegExp) => within(screen.getByRole('region', { name }))
// Intl separates the currency symbol with a special space in Portuguese.
const textOf = (element: HTMLElement) => element.textContent?.replaceAll('\u00a0', ' ')

describe('from a number to its query', () => {
  it('opens the definition, the SQL and the parameters, and comes back', async () => {
    const user = await openAnswer('card-drop-en')
    const number = screen.getByRole('link', { name: /R\$57,967\.30.*\sr1, see the query/ })
    number.focus()
    await user.keyboard('{Enter}')

    expect(screen.getByRole('heading', { name: /r1 Gross revenue/ })).toHaveFocus()
    const revenue = result(/r1 Gross revenue/)
    expect(revenue.getByRole('tab', { name: 'Query' })).toHaveAttribute('aria-selected', 'true')
    expect(revenue.getByText('r1.credit_card.change')).toBeVisible()
    expect(revenue.getByText('Sum of approved payments, by payment date.')).toBeVisible()
    expect(revenue.getAllByText(/FROM shop.payments p/)).toHaveLength(2)
    expect(revenue.getByText('$1 = 2026-02-01')).toBeVisible()
    expect(revenue.getByText('$2 = 2026-03-31')).toBeVisible()
    await expectNoAccessibilityProblems()

    await user.click(revenue.getByRole('button', { name: 'Back to the text' }))
    expect(number).toHaveFocus()
  })

  it('opens only the result of the selected number', async () => {
    const user = await openAnswer('card-drop-en')
    await user.click(screen.getByRole('link', { name: /60\.1 percentage points\sr2/ }))
    expect(result(/r2 Approval rate/).getByText('r2.total.change')).toBeVisible()
    expect(result(/r1 Gross revenue/).getByRole('tab', { name: 'Chart' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('does not link a fact about the dataset', async () => {
    await openAnswer('declined')
    expect(screen.getByText(/January 1, 2025/)).toBeVisible()
    expect(screen.queryByRole('link', { name: /January 1, 2025/ })).not.toBeInTheDocument()
  })
})

describe('charts and tables', () => {
  it('shows both periods of each segment and the change, in the order of the tool', async () => {
    await openAnswer('card-drop-en')
    const [first, second, third] = result(/r1 Gross revenue/)
      .getAllByRole('listitem')
      .map(textOf)
    expect(first).toContain('Credit card')
    expect(first).toContain('a decrease of R$57,967.30 (59.1%)')
    expect(first).toContain('February 2026: R$98,124.50')
    expect(first).toContain('March 2026: R$40,157.20')
    expect(second).toContain('Pix')
    expect(third).toContain('Boleto')
  })

  it('has the same values in the table', async () => {
    displayTable('wide')
    const user = await openAnswer('card-drop-en')
    const revenue = result(/r1 Gross revenue/)
    await user.click(revenue.getByRole('tab', { name: 'Table' }))
    const table = revenue.getByRole('table')
    const [head, cards, ...others] = within(table).getAllByRole('rowgroup')
    if (!head || !cards) throw new Error('The table has no groups')
    expect(within(head).getAllByRole('columnheader').map(textOf)).toEqual([
      'Payment method',
      'February 2026',
      'March 2026',
      'Change',
    ])
    expect(within(cards).getByRole('rowheader', { name: 'Credit card' })).toBeVisible()
    expect(within(cards).getAllByRole('cell').map(textOf)).toEqual([
      'R$98,124.50',
      'R$40,157.20',
      'a decrease of R$57,967.30 (59.1%)',
    ])
    // The names of the other segments and of the total, each in the group of its own values.
    expect(others.map((group) => within(group).getByRole('rowheader').textContent)).toEqual([
      'Pix',
      'Boleto',
      'Total',
    ])
    await expectNoAccessibilityProblems()
  })

  // Below this width the columns do not fit (the browser tests check that nothing is cut).
  it('has a line of its own for the name and for the change on a phone', async () => {
    displayTable('narrow')
    const user = await openAnswer('card-drop-en')
    const revenue = result(/r1 Gross revenue/)
    await user.click(revenue.getByRole('tab', { name: 'Table' }))
    const [head, name, values, change] = revenue.getAllByRole('row')
    expect(head).toHaveTextContent('February 2026March 2026')
    expect(name).toHaveTextContent('Credit card')
    expect(values).toHaveTextContent('R$98,124.50R$40,157.20')
    expect(change).toHaveTextContent('Change: a decrease of R$57,967.30 (59.1%)')
    await expectNoAccessibilityProblems()
  })

  it('writes the values in the language of the answer', async () => {
    await openAnswer('card-drop-pt')
    const [first] = result(/r1 Receita bruta/).getAllByRole('listitem')
    expect(first && textOf(first)).toContain('queda de R$ 57.967,30 (59,1%)')
    expect(first && textOf(first)).toContain('Março de 2026: R$ 40.157,20')
  })

  it('reads the line with the arrow keys, including a day without data', async () => {
    await openAnswer('charts')
    const point = result(/r2 Approval rate/).getByRole('slider', { name: 'Point in time' })
    expect(point).toHaveAttribute('aria-valuetext', 'June 7, 2026, 72.7%, 11 payment attempts')
    // The simulated browser does not move a slider with the keyboard.
    fireEvent.change(point, { target: { value: '3' } })
    expect(point).toHaveAttribute('aria-valuetext', 'June 4, 2026, no data, 0 payment attempts')
  })

  it('names a month by the days that the question covers', async () => {
    const user = await openAnswer('charts')
    const revenue = result(/r1 Gross revenue/)
    await user.click(revenue.getByRole('tab', { name: 'Table' }))
    expect(revenue.getByRole('rowheader', { name: /January 15\s–\s31, 2026/ })).toBeVisible()
  })

  it('warns about periods with different lengths only for sums', async () => {
    await openAnswer('card-drop-en')
    expect(result(/r1 Gross revenue/).getByText(/more days than the other/)).toBeVisible()
    expect(result(/r2 Approval rate/).queryByText(/more days than/)).not.toBeInTheDocument()
  })

  it('shows a single value without a chart', async () => {
    await openAnswer('number-check')
    const revenue = result(/r1 Net revenue/)
    expect(revenue.queryByRole('tab', { name: 'Chart' })).not.toBeInTheDocument()
    expect(revenue.getByRole('row', { name: /Total/ })).toHaveTextContent('R$182,041.15')
    await expectNoAccessibilityProblems()
  })
})
