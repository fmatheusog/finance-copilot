/**
 * Every metric compared with values calculated by hand from `db/src/testing/fixture.ts`.
 *
 * A wrong definition runs without errors and looks plausible, so the expected numbers must
 * not come from running the code. These are the payments of the store aurora:
 *
 * | # | Date  | Method | Status   | Cents | Channel     | Category | Refunds             |
 * |---|-------|--------|----------|-------|-------------|----------|---------------------|
 * | 1 | 02-10 | card   | declined | 10000 | website     | books    |                     |
 * | 2 | 02-10 | card   | approved | 10000 | website     | books    |                     |
 * | 3 | 02-28 | pix    | approved |  5050 | website     | games    | 03-01 2050          |
 * | 4 | 03-01 | pix    | approved |  3000 | mobile app  | books    | 03-15 1000, 03-31 500 |
 * | 5 | 03-10 | card   | declined |  7000 | marketplace | games    |                     |
 * | 6 | 03-11 | boleto | approved |  7001 | marketplace | games    |                     |
 * | 7 | 03-31 | card   | declined |  4000 | website     | books    |                     |
 */
import {
  DIMENSIONS,
  METRIC_IDS,
  METRICS,
  type MetricId,
  type MetricRequest,
  TIME_GROUPS,
} from '@finance-copilot/contracts'
import { connect } from '@finance-copilot/db'
import { testDatabaseUrl } from '@finance-copilot/db/testing'
import { afterAll, describe, expect, it } from 'vitest'
import { queryMetric } from './query-metric.ts'

const db = connect(testDatabaseUrl('query'))
afterAll(() => db.destroy())

const MARCH = { from: '2026-03-01', to: '2026-03-31' }
const FEBRUARY = { from: '2026-02-01', to: '2026-02-28' }

const ask = (request: Partial<MetricRequest> & { metric: MetricId }) =>
  queryMetric(db, 'aurora', { period: MARCH, ...request })

/** Segments as a plain object, to compare them with the expected values at a glance. */
const valuesOf = async (request: Partial<MetricRequest> & { metric: MetricId }) =>
  Object.fromEntries((await ask(request)).segments.map((s) => [s.key, s.measure.value]))

describe('totals of March', () => {
  it.each([
    // Payments 4 and 6: 3000 + 7001.
    ['gross_revenue', { value: 10_001, volume: null }],
    // Includes the refund of payment 3, which was paid in February: 2050 + 1000 + 500.
    ['refunds', { value: 3_550, volume: null }],
    // 10001 - 3550.
    ['net_revenue', { value: 6_451, volume: null }],
    // Payments 4 and 6, out of 4, 5, 6 and 7.
    ['approval_rate', { value: 0.5, volume: 4 }],
    // 10001 / 2. It is not rounded here.
    ['average_order_value', { value: 5_000.5, volume: 2 }],
  ] as const)('%s', async (metric, expected) => {
    expect((await ask({ metric })).total).toEqual(expected)
  })
})

describe('segments', () => {
  // 25051 / 4 orders. The average of the three channels would be 5842, and would give one
  // order of the marketplace the same weight as two of the website.
  it('do not become an average of averages in the total', async () => {
    const period = { from: '2026-02-01', to: '2026-03-31' }
    const request = { metric: 'average_order_value', group_by: 'sales_channel', period } as const
    expect((await ask(request)).total).toEqual({ value: 6_262.75, volume: 4 })
    expect(await valuesOf(request)).toEqual({
      website: 7_525,
      mobile_app: 3_000,
      marketplace: 7_001,
    })
  })

  it('shows a method without approved payments as zero, instead of leaving it out', async () => {
    expect(await valuesOf({ metric: 'gross_revenue', group_by: 'payment_method' })).toEqual({
      credit_card: 0,
      pix: 3_000,
      boleto: 7_001,
    })
  })

  // The website sold nothing in March but returned 2050 of a sale made in February.
  it('lets net revenue be negative', async () => {
    expect(await valuesOf({ metric: 'net_revenue', group_by: 'sales_channel' })).toEqual({
      website: -2_050,
      mobile_app: 1_500,
      marketplace: 7_001,
    })
  })

  it('separates a rate of zero from a rate that does not exist', async () => {
    const { segments } = await ask({ metric: 'approval_rate', group_by: 'product_category' })
    expect(segments).toEqual([
      { key: 'books', measure: { value: 0.5, volume: 2 } },
      { key: 'games', measure: { value: 0.5, volume: 2 } },
      { key: 'stationery', measure: { value: null, volume: 0 } },
      { key: 'music', measure: { value: null, volume: 0 } },
    ])
    expect(await valuesOf({ metric: 'approval_rate', group_by: 'payment_method' })).toEqual({
      credit_card: 0,
      pix: 1,
      boleto: 1,
    })
  })

  // March 1, 2026 is a Sunday, so it belongs to the week that starts on February 23.
  it('groups by week from Monday, including weeks without sales', async () => {
    expect(await valuesOf({ metric: 'gross_revenue', group_by: 'week' })).toEqual({
      '2026-02-23': 3_000,
      '2026-03-02': 0,
      '2026-03-09': 7_001,
      '2026-03-16': 0,
      '2026-03-23': 0,
      '2026-03-30': 0,
    })
  })

  it('groups by month and by day, including the first and the last day', async () => {
    const period = { from: FEBRUARY.from, to: MARCH.to }
    expect(await valuesOf({ metric: 'refunds', group_by: 'month', period })).toEqual({
      '2026-02-01': 0,
      '2026-03-01': 3_550,
    })
    const daily = await valuesOf({ metric: 'refunds', group_by: 'day' })
    expect(Object.keys(daily)).toHaveLength(31)
    expect(daily).toMatchObject({ '2026-03-01': 2_050, '2026-03-02': 0, '2026-03-31': 500 })
  })
})

describe('filters', () => {
  it('apply to payments and to refunds', async () => {
    // Pix: 3000 paid, minus 2050, 1000 and 500 returned.
    const pix = await ask({ metric: 'net_revenue', filters: { payment_method: 'pix' } })
    expect(pix.total.value).toBe(-550)
  })

  it('can be combined with each other and with a grouping', async () => {
    const result = await ask({
      metric: 'gross_revenue',
      period: FEBRUARY,
      group_by: 'product_category',
      filters: { sales_channel: 'website', product_category: 'books' },
    })
    expect(result.total.value).toBe(10_000)
    expect(result.segments.map((segment) => segment.key)).toEqual(['books'])
  })
})

describe('consistency', () => {
  // A join that repeats or loses rows changes the sum of the segments, but not always the
  // total. This covers every combination, including the ones without a hand calculation.
  const additive = METRIC_IDS.filter((metric) => METRICS[metric].additive)
  it.each(additive)('%s: the segments of any grouping add up to the total', async (metric) => {
    const { total } = await ask({ metric })
    for (const group_by of [...DIMENSIONS, ...TIME_GROUPS]) {
      const { segments } = await ask({ metric, group_by })
      const sum = segments.reduce((sum, segment) => sum + (segment.measure.value ?? 0), 0)
      expect({ group_by, sum }).toEqual({ group_by, sum: total.value })
    }
  })

  it.each(METRIC_IDS)('%s: a grouping does not change the total', async (metric) => {
    const { total } = await ask({ metric })
    for (const group_by of [...DIMENSIONS, ...TIME_GROUPS]) {
      expect((await ask({ metric, group_by })).total).toEqual(total)
    }
  })

  it.each(METRIC_IDS)('%s: a store without orders has zero or no value', async (metric) => {
    const { total } = await queryMetric(db, 'cedro', { metric, period: MARCH })
    expect(total.value).toBe(METRICS[metric].additive ? 0 : null)
  })
})

describe('executed query', () => {
  // The visitor sees this text, so it has to be the real one. The values of the request are
  // parameters, which is also what prevents SQL injection.
  it('is returned with the values of the request as parameters', async () => {
    const { queries } = await ask({
      metric: 'gross_revenue',
      group_by: 'month',
      filters: { payment_method: 'pix' },
    })
    expect(queries).toHaveLength(1)
    expect(queries[0]?.parameters).toEqual(['2026-03-01', '2026-03-31', 'pix'])
    expect(queries[0]?.sql).toMatchInlineSnapshot(`
      "SELECT date_trunc('month', p.paid_on::timestamp)::date::text AS key,
        sum(p.amount_cents) AS numerator,
        NULL::bigint AS denominator
      FROM shop.payments p
      JOIN shop.orders o ON o.store_id = p.store_id AND o.id = p.order_id
      WHERE p.paid_on BETWEEN $1 AND $2
        AND p.status = 'approved'
        AND p.method = $3
      GROUP BY key
      ORDER BY key"
    `)
  })
})

describe('requests that cannot be answered', () => {
  it.each([
    [{ period: { from: '2024-12-31', to: '2025-01-31' } }, 'There is only data from 2025-01-01'],
    [{ period: { from: '2026-12-01', to: '2027-01-01' } }, 'There is only data from 2025-01-01'],
    [{ period: { from: '2026-03-31', to: '2026-03-01' } }, 'after its end'],
    [{ period: { from: '2026-02-01', to: '2026-02-30' } }, '2026-02-30 is not a valid date'],
    [{ filters: { product_category: 'furniture' } }, 'This store does not sell furniture'],
    [
      { group_by: 'day', period: { from: '2026-01-01', to: '2026-04-03' } },
      'Group by week or month instead',
    ],
  ] as const)('%j', async (request, message) => {
    await expect(ask({ metric: 'gross_revenue', ...request })).rejects.toThrow(message)
  })

  it('accepts the longest period that can be grouped by day', async () => {
    const period = { from: '2026-01-01', to: '2026-04-02' }
    const { segments } = await ask({ metric: 'gross_revenue', group_by: 'day', period })
    expect(segments).toHaveLength(92)
  })

  it('stops when the request was canceled', async () => {
    const signal = AbortSignal.abort()
    const canceled = queryMetric(
      db,
      'aurora',
      { metric: 'gross_revenue', period: MARCH },
      { signal },
    )
    await expect(canceled).rejects.toThrow()
  })
})
