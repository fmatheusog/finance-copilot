import type { ComparisonResult, Measure, MetricResult } from '@finance-copilot/contracts'
import { describe, expect, it } from 'vitest'
import { checkText, datasetReferences, resultReferences } from './references.ts'

const sum = (value: number): Measure => ({ value, volume: null })
const period = { from: '2026-03-01', to: '2026-03-31' }

const monthly: MetricResult = {
  kind: 'metric',
  request: { metric: 'average_order_value', period, group_by: 'month' },
  total: { value: 5_000, volume: 1_200 },
  segments: [{ key: '2026-03-01', measure: { value: 5_000, volume: 1_200 } }],
  queries: [],
}

const comparison: ComparisonResult = {
  kind: 'comparison',
  request: {
    metric: 'gross_revenue',
    first_period: { from: '2026-02-01', to: '2026-02-28' },
    second_period: period,
    group_by: 'payment_method',
  },
  same_length: false,
  total: { first: sum(200), second: sum(100), difference: -100, relative_change: -0.5 },
  segments: [
    {
      key: 'pix',
      change: { first: sum(200), second: sum(100), difference: -100, relative_change: -0.5 },
    },
  ],
  queries: [],
}

describe('resultReferences', () => {
  it('names every value, volume and date of a metric', () => {
    expect(Object.fromEntries(resultReferences('r1', monthly, 'en'))).toEqual({
      'r1.period': 'March 2026',
      'r1.total': 'R$50.00',
      'r1.total.volume': '1,200 orders with an approved payment',
      'r1.2026-03-01.label': 'March 2026',
      'r1.2026-03-01': 'R$50.00',
      'r1.2026-03-01.volume': '1,200 orders with an approved payment',
    })
  })

  it('names both sides and the change of a comparison', () => {
    expect(Object.fromEntries(resultReferences('r2', comparison, 'en'))).toEqual({
      'r2.first_period': 'February 2026',
      'r2.second_period': 'March 2026',
      'r2.total.first': 'R$2.00',
      'r2.total.second': 'R$1.00',
      'r2.total.change': 'a decrease of R$1.00 (50.0%)',
      'r2.pix.first': 'R$2.00',
      'r2.pix.second': 'R$1.00',
      'r2.pix.change': 'a decrease of R$1.00 (50.0%)',
    })
  })
})

describe('checkText', () => {
  const references = new Map([...datasetReferences('en'), ...resultReferences('r1', monthly, 'en')])

  it('replaces references and links them to their step', () => {
    expect(checkText('It was [[r1.total]] until [[dataset.today]].', references)).toEqual({
      ok: true,
      inlines: [
        { type: 'text', text: 'It was ' },
        { type: 'value', text: 'R$50.00', reference: 'r1.total', step: 'r1' },
        { type: 'text', text: ' until ' },
        { type: 'value', text: 'Dec 31, 2026', reference: 'dataset.today', step: null },
        { type: 'text', text: '.' },
      ],
    })
  })

  // Each of these would show the visitor something that no query returned.
  it.each([
    ['a number without reference', 'Revenue was R$ 50.00.', '"50.00." has a digit'],
    ['a year', 'In March 2026 it fell.', '"2026" has a digit'],
    ['a digit next to a reference', '[[r1.total]]0', '"0" has a digit'],
    ['a digit of another alphabet', 'It was ٥٠.', 'has a digit'],
    ['a fraction character', 'It fell by ½.', 'has a digit'],
    ['a digit joined to a letter', 'On ㏠ it fell.', 'has a digit'],
    ['an emoji that is a number', 'Sales were 💯.', 'emoji or an invisible'],
    // It would show the digits of the value in the opposite order.
    ['a change of direction', 'It was \u202e[[r1.total]].', 'emoji or an invisible'],
    ['a year in words', 'In two thousand and twenty-six.', 'date in words'],
    ['a year in Portuguese words', 'Em dois mil e vinte e seis.', 'date in words'],
    ['a reference that does not exist', 'It was [[r9.total]].', '[[r9.total]] does not exist'],
    ['a reference of the prototype', 'It was [[constructor]].', 'does not exist'],
    [
      'a value in the place of a name',
      'First was [[r1.total]] with [[r1.total]].',
      'twice in a row',
    ],
    ['a reference that is not closed', 'It was [[r.total.', 'incomplete reference'],
  ])('refuses %s', (_, text, problem) => {
    const checked = checkText(text, references)
    expect(checked.ok ? [] : checked.problems.join()).toContain(problem)
  })

  it('accepts the same value in two sentences', () => {
    expect(checkText('It was [[r1.total]]. Yes, [[r1.total]].', references).ok).toBe(true)
  })

  it('accepts a text without numbers', () => {
    expect(checkText('I cannot answer that.', references).ok).toBe(true)
  })
})
