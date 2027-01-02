import { Value } from 'typebox/value'
import { describe, expect, it } from 'vitest'
import { ComparisonRequestSchema, MetricRequestSchema } from './metrics.ts'

const period = { from: '2026-03-01', to: '2026-03-31' }
const metricRequest = { metric: 'gross_revenue', period, filters: { payment_method: 'pix' } }
const comparisonRequest = {
  metric: 'gross_revenue',
  first_period: period,
  second_period: period,
  filters: { payment_method: 'pix' },
}

// A manipulated model can send anything. A store must be refused, and not just ignored, so
// that the attempt is visible and nobody starts to use the field by mistake.
describe('requests from the model', () => {
  const store = { store_id: 'boreal' }

  it.each([
    ['at the root', { ...metricRequest, ...store }],
    ['in the period', { ...metricRequest, period: { ...period, ...store } }],
    ['in the filters', { ...metricRequest, filters: store }],
  ])('query_metric refuses a store %s', (_, request) => {
    expect(Value.Check(MetricRequestSchema, metricRequest)).toBe(true)
    expect(Value.Check(MetricRequestSchema, request)).toBe(false)
  })

  it.each([
    ['at the root', { ...comparisonRequest, ...store }],
    ['in the first period', { ...comparisonRequest, first_period: { ...period, ...store } }],
    ['in the second period', { ...comparisonRequest, second_period: { ...period, ...store } }],
    ['in the filters', { ...comparisonRequest, filters: store }],
  ])('compare_periods refuses a store %s', (_, request) => {
    expect(Value.Check(ComparisonRequestSchema, comparisonRequest)).toBe(true)
    expect(Value.Check(ComparisonRequestSchema, request)).toBe(false)
  })
})
