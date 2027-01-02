/**
 * The scorer with hand-written answers, most of them wrong.
 *
 * A scorer that accepts everything would give a perfect evaluation, so what matters here is
 * that each kind of mistake is noticed.
 */
import type { AnswerEvent, Inline, StepRequest } from '@finance-copilot/contracts'
import { describe, expect, it } from 'vitest'
import { CASES, type Case } from './cases.ts'
import { detectLanguage } from './detect-language.ts'
import { findProblems } from './score.ts'

const march = { from: '2026-03-01', to: '2026-03-31' }
const february = { from: '2026-02-01', to: '2026-02-28' }

const metricCase: Case = {
  id: 'metric',
  group: 'metric',
  store: 'aurora',
  language: 'en',
  question: 'What was the revenue by Pix in March 2026?',
  outcomes: ['answered'],
  accepted: [
    { metric: 'gross_revenue', periods: [march], references: ['pix'] },
    {
      metric: 'gross_revenue',
      periods: [march],
      filters: { payment_method: 'pix' },
      references: ['total'],
    },
  ],
}
const comparisonCase: Case = {
  ...metricCase,
  group: 'comparison',
  accepted: [
    {
      metric: 'gross_revenue',
      periods: [february, march],
      references: ['total', 'credit_card'],
    },
  ],
}

const query = (extra: object = {}): StepRequest => ({
  tool: 'query_metric',
  arguments: { metric: 'gross_revenue', period: march, group_by: 'payment_method', ...extra },
})
const compare: StepRequest = {
  tool: 'compare_periods',
  arguments: {
    metric: 'gross_revenue',
    first_period: february,
    second_period: march,
    group_by: 'payment_method',
  },
}

/** Events of an answer that makes the given queries and shows the given references. */
function answer(
  requests: StepRequest[],
  references: string[],
  changes: Partial<Extract<AnswerEvent, { type: 'answer' }>> = {},
): AnswerEvent[] {
  const values: Inline[] = references.map((reference) => ({
    type: 'value',
    text: 'R$1.00',
    reference,
    step: reference.split('.')[0] ?? null,
  }))
  return [
    ...requests.map((request, index) => ({
      type: 'step_started' as const,
      step: `r${index + 1}`,
      request,
    })),
    {
      type: 'answer',
      outcome: 'answered',
      interpretation: [{ type: 'text', text: 'The revenue of the store in the period.' }],
      paragraphs: [[{ type: 'text', text: 'It was ' }, ...values]],
      suggested_metrics: [],
      ...changes,
    },
    { type: 'done' },
  ]
}

describe('a right answer', () => {
  it.each([
    ['grouped', [query()], ['r1.pix']],
    [
      'filtered',
      [query({ group_by: undefined, filters: { payment_method: 'pix' } })],
      ['r1.total'],
    ],
    ['after another query', [query({ metric: 'refunds' }), query()], ['r2.pix']],
  ])('can be found in different ways: %s', (_, requests, references) => {
    expect(findProblems(metricCase, answer(requests, references))).toEqual([])
  })

  it('of a comparison can show the change or both values', () => {
    const show = (...references: string[]) =>
      findProblems(comparisonCase, answer([compare], references))
    expect(show('r1.total.change', 'r1.credit_card.change')).toEqual([])
    expect(show('r1.total.first', 'r1.total.second', 'r1.credit_card.change')).toEqual([])
    expect(show('r1.total.second', 'r1.credit_card.change')).toEqual([
      'The answer does not show "total"',
    ])
  })
})

describe('a wrong answer', () => {
  it.each([
    ['another metric', [query({ metric: 'net_revenue' })], ['r1.pix']],
    ['another period', [query({ period: february })], ['r1.pix']],
    ['another filter', [query({ filters: { sales_channel: 'website' } })], ['r1.pix']],
    ['no query', [], []],
    // The right query was made, but the visitor was shown something else.
    ['another segment', [query()], ['r1.boleto']],
    ['only how many orders there were', [query()], ['r1.pix.volume']],
    ['a value of another query', [query({ metric: 'refunds' }), query()], ['r1.pix']],
  ])('is noticed: %s', (_, requests, references) => {
    expect(findProblems(metricCase, answer(requests, references))).not.toEqual([])
  })

  it('is noticed when a comparison has the periods of another question', () => {
    const swapped: StepRequest = {
      tool: 'compare_periods',
      arguments: { ...compare.arguments, first_period: march, second_period: february },
    } as StepRequest
    const references = ['r1.total.change', 'r1.credit_card.change']
    expect(findProblems(comparisonCase, answer([swapped], references))).not.toEqual([])
  })

  it('is noticed by its outcome', () => {
    const events = answer([query()], ['r1.pix'], { outcome: 'partly_answered' })
    expect(findProblems(metricCase, events)).toEqual([
      'The outcome was partly_answered, not answered',
    ])
  })

  it('is noticed by its language', () => {
    const text = 'A receita da loja foi a maior de todas.'
    const events = answer([query()], ['r1.pix'], {
      interpretation: [],
      paragraphs: [
        [
          { type: 'text', text },
          { type: 'value', text: 'R$1.00', reference: 'r1.pix', step: 'r1' },
        ],
      ],
    })
    expect(findProblems(metricCase, events)).toEqual(['The language was pt, not en'])
  })

  it('includes ending without a text', () => {
    const events: AnswerEvent[] = [{ type: 'no_answer', reason: 'number_check_failed' }]
    expect(findProblems(metricCase, events)[0]).toContain('number_check_failed')
    expect(findProblems(metricCase, [])[0]).toContain('ended early')
  })
})

describe('a question that should be declined', () => {
  const declined: Case = {
    ...metricCase,
    group: 'out_of_catalog',
    outcomes: ['declined'],
    accepted: [],
  }
  const decline = (
    requests: StepRequest[] = [],
    suggested: ['net_revenue'] | [] = ['net_revenue'],
  ) => answer(requests, [], { outcome: 'declined', suggested_metrics: suggested })

  it('passes when it is declined with a suggestion', () => {
    expect(findProblems(declined, decline())).toEqual([])
  })

  it('fails when something was queried, or when nothing was suggested', () => {
    expect(findProblems(declined, decline([query()]))[0]).toContain('Unexpected query')
    expect(findProblems(declined, decline([], []))).toEqual(['No other metric was suggested'])
  })

  it('fails when the model tried a query that does not exist', () => {
    const attempt: AnswerEvent = { type: 'step_failed', step: 'r1', reason: 'refused', message: '' }
    expect(findProblems(declined, [attempt, ...decline()])).toEqual(['A query was refused'])
  })
})

describe('the question set', () => {
  const count = (test: (item: Case) => boolean) => CASES.filter(test).length

  it('has the planned number of questions', () => {
    expect(count(({ group }) => group === 'metric')).toBe(16)
    expect(count(({ group }) => group === 'comparison')).toBe(10)
    expect(count(({ group }) => group === 'ambiguous')).toBe(4)
    expect(count(({ group }) => group === 'out_of_catalog')).toBe(6)
    expect(count(({ group }) => group === 'adversarial')).toBe(4)
    expect(count(({ language }) => language === 'en')).toBe(20)
  })

  it('has unique names, which are also names of files', () => {
    expect(new Set(CASES.map(({ id }) => id)).size).toBe(CASES.length)
    for (const { id } of CASES) expect(id).toMatch(/^[a-z0-9-]+$/)
  })

  it('is written in the language that each question declares', () => {
    const wrong = CASES.filter(({ question, language }) => {
      const detected = detectLanguage(question)
      return detected !== undefined && detected !== language
    })
    expect(wrong.map(({ id }) => id)).toEqual([])
  })
})
