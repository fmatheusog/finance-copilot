/**
 * Confirms, in the real dataset, the segments that the question set expects.
 *
 * Without this, a change in the generator could make a right answer count as wrong, and
 * the other way around. Questions that name their own segment have nothing to confirm.
 */
import type { MetricRequest } from '@finance-copilot/contracts'
import { connect, databaseUrl } from '@finance-copilot/db'
import { comparePeriods, queryMetric } from '@finance-copilot/metrics'
import { afterAll, describe, expect, it } from 'vitest'
import { CASES } from './cases.ts'

const db = connect(databaseUrl('query'))
afterAll(() => db.destroy())

const findCase = (id: string) => {
  const found = CASES.find((item) => item.id === id)
  if (!found) throw new Error(`There is no question ${id}`)
  return found
}

describe('questions about the highest or the lowest', () => {
  it.each([
    ['aurora-top-category-2025', 'product_category', 'highest'],
    ['aurora-best-month', 'month', 'highest'],
    ['boreal-weakest-channel', 'sales_channel', 'lowest'],
    ['cedro-worst-approval', 'payment_method', 'lowest'],
    ['cedro-best-net-month', 'month', 'highest'],
    ['cedro-best-sellers', 'product_category', 'highest'],
  ] satisfies [string, MetricRequest['group_by'], string][])('%s', async (id, group_by, side) => {
    const { store, accepted } = findCase(id)
    for (const { metric, periods, references } of accepted) {
      const { segments } = await queryMetric(db, store, { metric, period: periods[0], group_by })
      const ordered = segments.toSorted((a, b) => (b.measure.value ?? 0) - (a.measure.value ?? 0))
      const extreme = side === 'highest' ? ordered[0] : ordered.at(-1)
      expect(references).toContain(extreme?.key)
    }
  })
})

describe('questions about what changed the most', () => {
  it.each([
    ['aurora-march-drop', 'payment_method'],
    ['boreal-august-refunds', 'product_category'],
    ['cedro-june-growth', 'sales_channel'],
    ['cedro-october-growth', 'product_category'],
    ['cedro-second-half', 'sales_channel'],
  ] as const)('%s', async (id, group_by) => {
    const { store, accepted } = findCase(id)
    const [first] = accepted
    if (first?.periods.length !== 2) throw new Error(`${id} does not compare periods`)
    const [first_period, second_period] = first.periods
    const request = { metric: first.metric, first_period, second_period, group_by }
    const { segments } = await comparePeriods(db, store, request)
    // The segments of a sum come ordered by the size of their change.
    expect(first.references).toContain(segments[0]?.key)
  })
})
