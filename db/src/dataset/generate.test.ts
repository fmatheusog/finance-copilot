import { DATASET_START, type StoreId, TODAY } from '@finance-copilot/contracts'
import { describe, expect, it } from 'vitest'
import { generateDataset, type PaymentRow, type StoreRows } from './generate.ts'

const dataset = generateDataset()
const store = (id: StoreId): StoreRows => {
  const found = dataset.stores.find((rows) => rows.id === id)
  if (!found) throw new Error(`Missing store ${id}`)
  return found
}

const inMonth = (month: string) => (row: PaymentRow) => row.paidOn.startsWith(month)
const revenue = (rows: PaymentRow[]) =>
  rows.reduce((sum, row) => sum + (row.status === 'approved' ? row.cents : 0), 0)

describe('generateDataset', () => {
  // Evaluation questions, recordings and the demo depend on these exact rows. If this
  // fails, the change affects all of them: update the value only when that is the intention.
  it('always gives the same rows', () => {
    expect(generateDataset().version).toBe(dataset.version)
    expect(dataset.version).toMatchInlineSnapshot(`"c9372fb69afa"`)
  })

  it('has at least 100,000 orders, the size used to measure latency', () => {
    const orders = dataset.stores.reduce((sum, rows) => sum + rows.orders.length, 0)
    expect(orders).toBeGreaterThanOrEqual(100_000)
  })

  it('covers the whole period and nothing outside it', () => {
    for (const { payments, refunds } of dataset.stores) {
      expect(payments[0]?.paidOn).toBe(DATASET_START)
      expect(payments.at(-1)?.paidOn).toBe(TODAY)
      expect(refunds.every((refund) => refund.refundedOn <= TODAY)).toBe(true)
    }
  })

  it('only returns approved payments, after they were made and up to their amount', () => {
    for (const { payments, refunds } of dataset.stores) {
      for (const refund of refunds) {
        const payment = payments[refund.paymentId - 1]
        expect(payment?.status).toBe('approved')
        expect(refund.refundedOn > (payment?.paidOn ?? '')).toBe(true)
        expect(refund.cents).toBeLessThanOrEqual(payment?.cents ?? 0)
      }
    }
  })
})

// Comparison questions expect these answers. If an event were too weak to stand out from
// the random variation, a right answer from the assistant would count as wrong.
describe('planted events', () => {
  it('card-approvals-drop: the card explains the lower revenue of March', () => {
    const { payments } = store('aurora')
    const change = (method: string) => {
      const rows = payments.filter((row) => row.method === method)
      return revenue(rows.filter(inMonth('2026-03'))) - revenue(rows.filter(inMonth('2026-02')))
    }
    const total = change('credit_card') + change('pix') + change('boleto')
    expect(total).toBeLessThan(-0.1 * revenue(payments.filter(inMonth('2026-02'))))
    expect(-change('credit_card')).toBeGreaterThan(2 * Math.abs(change('pix')))
    expect(-change('credit_card')).toBeGreaterThan(2 * Math.abs(change('boleto')))
  })

  it('furniture-refunds: furniture has most of the refunds after August', () => {
    const { orders, payments, refunds } = store('boreal')
    const byCategory = new Map<string, number>()
    for (const refund of refunds) {
      if (refund.refundedOn < '2026-08-01' || refund.refundedOn > '2026-09-30') continue
      const order = orders[(payments[refund.paymentId - 1]?.orderId ?? 0) - 1]
      const category = order?.category ?? 'unknown'
      byCategory.set(category, (byCategory.get(category) ?? 0) + refund.cents)
    }
    const furniture = byCategory.get('furniture') ?? 0
    const others = [...byCategory.values()].reduce((sum, cents) => sum + cents, 0) - furniture
    expect(furniture).toBeGreaterThan(others * 3)
  })

  it('app-growth: the app explains the higher revenue of June', () => {
    const { orders, payments } = store('cedro')
    const change = (channel: string) => {
      const rows = payments.filter((row) => orders[row.orderId - 1]?.channel === channel)
      return revenue(rows.filter(inMonth('2026-06'))) - revenue(rows.filter(inMonth('2026-05')))
    }
    expect(change('mobile_app')).toBeGreaterThan(2 * Math.abs(change('website')))
    expect(change('mobile_app')).toBeGreaterThan(2 * Math.abs(change('marketplace')))
  })

  it('cycling-prices: cycling orders cost much more from October', () => {
    const { orders, payments } = store('cedro')
    const averageOf = (month: string) => {
      const rows = payments.filter(
        (row) =>
          row.status === 'approved' &&
          inMonth(month)(row) &&
          orders[row.orderId - 1]?.category === 'cycling',
      )
      return revenue(rows) / rows.length
    }
    for (const month of ['2026-10', '2026-11', '2026-12']) {
      expect(averageOf(month)).toBeGreaterThan(averageOf('2026-09') * 1.5)
    }
  })
})
