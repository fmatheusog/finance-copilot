/**
 * Comparisons checked by hand, with the payments listed in `query-metric.db.test.ts`.
 *
 * In February: 10000 by card and 5050 by pix. In March: 3000 by pix and 7001 by boleto.
 */
import { connect } from '@finance-copilot/db'
import { testDatabaseUrl } from '@finance-copilot/db/testing'
import { afterAll, describe, expect, it } from 'vitest'
import { comparePeriods } from './compare-periods.ts'
import { InvalidRequestError } from './validate.ts'

const db = connect(testDatabaseUrl('query'))
afterAll(() => db.destroy())

const FEBRUARY = { from: '2026-02-01', to: '2026-02-28' }
const MARCH = { from: '2026-03-01', to: '2026-03-31' }
const periods = { first_period: FEBRUARY, second_period: MARCH }

describe('sums', () => {
  it('puts the largest change first, whether it is a rise or a fall', async () => {
    const result = await comparePeriods(db, 'aurora', {
      metric: 'gross_revenue',
      group_by: 'payment_method',
      ...periods,
    })
    expect(result.total).toMatchObject({ difference: -5_049, relative_change: -5_049 / 15_050 })
    expect(
      result.segments.map(({ key, change }) => [key, change.difference, change.relative_change]),
    ).toEqual([
      ['credit_card', -10_000, -1],
      // It had nothing in February, so there is no percentage.
      ['boleto', 7_001, null],
      ['pix', -2_050, -2_050 / 5_050],
    ])
  })

  it('adds up the changes of the segments to the change of the total', async () => {
    for (const metric of ['gross_revenue', 'refunds', 'net_revenue'] as const) {
      for (const group_by of ['payment_method', 'sales_channel', 'product_category'] as const) {
        const { total, segments } = await comparePeriods(db, 'aurora', {
          metric,
          group_by,
          ...periods,
        })
        const sum = segments.reduce((sum, { change }) => sum + (change.difference ?? 0), 0)
        expect(sum).toBe(total.difference)
      }
    }
  })

  // From -2050 to zero would be "-100%", which reads as a fall.
  it('gives no percentage when the first value is negative', async () => {
    const { total } = await comparePeriods(db, 'aurora', {
      metric: 'net_revenue',
      // On March 1 the website only had a refund. It had nothing else in the month.
      first_period: { from: '2026-03-01', to: '2026-03-01' },
      second_period: { from: '2026-03-02', to: '2026-03-31' },
      filters: { sales_channel: 'website' },
    })
    expect(total.first.value).toBe(-2_050)
    expect(total.difference).toBe(2_050)
    expect(total.relative_change).toBeNull()
  })
})

describe('rates', () => {
  // An average is money, so it has a percentage, but its segments do not add up.
  it('compares averages with their volume and percentage', async () => {
    const { total } = await comparePeriods(db, 'aurora', {
      metric: 'average_order_value',
      ...periods,
    })
    expect(total).toEqual({
      first: { value: 7_525, volume: 2 },
      second: { value: 5_000.5, volume: 2 },
      difference: -2_524.5,
      relative_change: -2_524.5 / 7_525,
    })
  })

  it('shows both values and volumes in the usual order, without ranking', async () => {
    const { total, segments } = await comparePeriods(db, 'aurora', {
      metric: 'approval_rate',
      group_by: 'payment_method',
      ...periods,
    })
    expect(total.first).toEqual({ value: 2 / 3, volume: 3 })
    expect(total.second).toEqual({ value: 0.5, volume: 4 })
    // Percentage points, and never a percentage of a percentage.
    expect(total.difference).toBeCloseTo(-1 / 6)
    expect(total.relative_change).toBeNull()

    expect(segments.map((segment) => segment.key)).toEqual(['credit_card', 'pix', 'boleto'])
    // There was no boleto in February, so there is nothing to compare with.
    expect(segments[2]?.change).toMatchObject({
      first: { value: null, volume: 0 },
      second: { value: 1, volume: 1 },
      difference: null,
    })
  })
})

describe('periods', () => {
  it('says when they have different lengths', async () => {
    const request = { metric: 'refunds', ...periods } as const
    expect((await comparePeriods(db, 'aurora', request)).same_length).toBe(false)
    const sameLength = { ...request, second_period: { from: '2026-03-01', to: '2026-03-28' } }
    expect((await comparePeriods(db, 'aurora', sameLength)).same_length).toBe(true)
  })

  it('are both checked', async () => {
    const invalid = { from: '2027-01-01', to: '2027-01-31' }
    for (const change of [{ first_period: invalid }, { second_period: invalid }]) {
      await expect(
        comparePeriods(db, 'aurora', { metric: 'refunds', ...periods, ...change }),
      ).rejects.toThrow('There is only data from')
    }
  })

  // The result would say that a rise was a fall.
  it('are refused in the wrong order', async () => {
    const swapped = { first_period: periods.second_period, second_period: periods.first_period }
    await expect(comparePeriods(db, 'aurora', { metric: 'refunds', ...swapped })).rejects.toThrow(
      InvalidRequestError,
    )
  })

  it('returns one query for each period', async () => {
    const { queries } = await comparePeriods(db, 'aurora', { metric: 'refunds', ...periods })
    expect(queries.map((query) => query.parameters)).toEqual([
      ['2026-02-01', '2026-02-28'],
      ['2026-03-01', '2026-03-31'],
    ])
  })
})
