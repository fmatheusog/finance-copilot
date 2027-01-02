/**
 * SYNTHETIC answers, written by hand for tests and for development.
 *
 * No model and no database produced them, and their numbers are not in the dataset. They are
 * never part of a build: only tests and the development server import this file. The real
 * recordings of the demo are exported from real runs (ADR 0007).
 */
import {
  type AnswerEvent,
  type Change,
  type ComparisonRequest,
  type ComparisonResult,
  type ExecutedQuery,
  formatChange,
  formatPeriod,
  formatValue,
  type Inline,
  type Language,
  METRICS,
  type Measure,
  type MetricRequest,
  type MetricResult,
  type Period,
  type Sample,
  type Status,
  type Store,
  type StoreId,
} from '@finance-copilot/contracts'

export const MODEL = 'synthetic-model'

export const STORES: Store[] = [
  { id: 'aurora', name: 'Aurora Livros', description: 'Books, games and stationery' },
  { id: 'boreal', name: 'Boreal Casa', description: 'Furniture, decoration and kitchen' },
  { id: 'cedro', name: 'Cedro Aventura', description: 'Camping, cycling and running gear' },
]

export const STATUS: Status = { stores: STORES, live_model: MODEL }

const month = (name: string): Period => {
  const days = new Date(Date.UTC(Number(name.slice(0, 4)), Number(name.slice(5)), 0)).getUTCDate()
  return { from: `${name}-01`, to: `${name}-${days}` }
}

/** A query like the ones of the catalog. Its text is only an example. */
const query = ({ from, to }: Period, grouping = 'NULL::text'): ExecutedQuery => ({
  sql: `SELECT ${grouping} AS key,
  sum(p.amount_cents) AS numerator,
  NULL::bigint AS denominator
FROM shop.payments p
JOIN shop.orders o ON o.store_id = p.store_id AND o.id = p.order_id
WHERE p.paid_on BETWEEN $1 AND $2
  AND p.status = 'approved'
GROUP BY key
ORDER BY key`,
  parameters: [from, to],
})

/** A ratio with its volume, or an amount when there is no volume. */
const measure = (value: number | null, volume: number | null = null): Measure => ({ value, volume })

/** The total of sums, or the average weighted by the volume of ratios. */
function total(measures: Measure[]): Measure {
  const volume = measures.reduce((sum, item) => sum + (item.volume ?? 0), 0)
  if (volume === 0) return measure(measures.reduce((sum, item) => sum + (item.value ?? 0), 0))
  const parts = measures.reduce((sum, item) => sum + (item.value ?? 0) * (item.volume ?? 0), 0)
  return measure(parts / volume, volume)
}

export function metricResult(
  request: MetricRequest,
  values: Measure | Record<string, Measure>,
): MetricResult {
  const single = 'volume' in values
  const segments = single
    ? []
    : Object.entries(values).map(([key, value]) => ({ key, measure: value }))
  return {
    kind: 'metric',
    request,
    total: single ? (values as Measure) : total(segments.map((segment) => segment.measure)),
    segments,
    queries: [query(request.period, request.group_by && 'p.method')],
  }
}

export function comparisonResult(
  request: ComparisonRequest,
  values: Record<string, [Measure, Measure]>,
  sameLength = true,
): ComparisonResult {
  const change = (first: Measure, second: Measure): Change => {
    const known = first.value !== null && second.value !== null
    const difference = known ? (second.value ?? 0) - (first.value ?? 0) : null
    const relative = METRICS[request.metric].unit === 'money' && difference !== null && first.value
    return { first, second, difference, relative_change: relative ? difference / relative : null }
  }
  const pairs = Object.values(values)
  return {
    kind: 'comparison',
    request,
    same_length: sameLength,
    total: change(total(pairs.map(([first]) => first)), total(pairs.map(([, second]) => second))),
    segments: Object.entries(values)
      .filter(() => request.group_by)
      .map(([key, [first, second]]) => ({ key, change: change(first, second) })),
    queries: [
      query(request.first_period, request.group_by && 'p.method'),
      query(request.second_period, request.group_by && 'p.method'),
    ],
  }
}

/** Writes a text with values inside, as the number check of the agent does. */
function text(parts: TemplateStringsArray, ...values: [reference: string, text: string][]) {
  return parts.flatMap((part, index): Inline[] => {
    const value = values[index]
    const words: Inline[] = part ? [{ type: 'text', text: part }] : []
    if (!value) return words
    const [reference, written] = value
    const step = reference.startsWith('dataset') ? null : (reference.split('.')[0] ?? null)
    return [...words, { type: 'value', text: written, reference, step }]
  })
}

const finished = (step: string, result: MetricResult | ComparisonResult): AnswerEvent[] => [
  {
    type: 'step_started',
    step,
    request:
      result.kind === 'metric'
        ? { tool: 'query_metric', arguments: result.request }
        : { tool: 'compare_periods', arguments: result.request },
  },
  { type: 'step_finished', step, result },
]

const answer = (
  paragraphs: Inline[][],
  rest: Partial<Extract<AnswerEvent, { type: 'answer' }>> = {},
): AnswerEvent => ({
  type: 'answer',
  outcome: 'answered',
  interpretation: [],
  paragraphs,
  suggested_metrics: [],
  ...rest,
})

interface SyntheticAnswer {
  sample: Sample
  /** What happens between `started` and `done`. An `error` at the end replaces `done`. */
  events: AnswerEvent[]
}

const february = month('2026-02')
const march = month('2026-03')

/** The main example: a fall in revenue explained by the approval of one payment method. */
function cardDrop(language: Language): AnswerEvent[] {
  const revenue = comparisonResult(
    {
      metric: 'gross_revenue',
      first_period: february,
      second_period: march,
      group_by: 'payment_method',
    },
    {
      credit_card: [measure(9_812_450), measure(4_015_720)],
      pix: [measure(6_204_310), measure(6_391_040)],
      boleto: [measure(1_322_090), measure(1_287_660)],
    },
    false,
  )
  const approval = comparisonResult(
    {
      metric: 'approval_rate',
      first_period: february,
      second_period: march,
      filters: { payment_method: 'credit_card' },
    },
    { credit_card: [measure(0.9029, 1020), measure(0.3017, 1034)] },
    false,
  )
  const write = (metric: 'gross_revenue' | 'approval_rate', change: Change | undefined) =>
    change ? formatChange(metric, change, language) : ''
  const all = write('gross_revenue', revenue.total)
  const cards = write('gross_revenue', revenue.segments[0]?.change)
  const rate = write('approval_rate', approval.total)
  const periods = `${formatPeriod(march, language)}`
  return [
    ...finished('r1', revenue),
    ...finished('r2', approval),
    language === 'en'
      ? answer(
          [
            text`Gross revenue had ${['r1.total.change', all]} in ${['r1.second_period', periods]}. Most of the change is in credit card, with ${['r1.credit_card.change', cards]}.`,
            text`In the same period, the approval rate of credit card had ${['r2.total.change', rate]}.`,
          ],
          {
            interpretation: text`gross revenue in ${['r1.second_period', periods]} against the month before, by payment method.`,
          },
        )
      : answer(
          [
            text`A receita bruta teve ${['r1.total.change', all]} em ${['r1.second_period', periods]}. A maior parte da mudança está no cartão de crédito, com ${['r1.credit_card.change', cards]}.`,
            text`No mesmo período, a taxa de aprovação do cartão de crédito teve ${['r2.total.change', rate]}.`,
          ],
          {
            interpretation: text`receita bruta em ${['r1.second_period', periods]} em comparação com o mês anterior, por forma de pagamento.`,
          },
        ),
  ]
}

const categories = metricResult(
  { metric: 'gross_revenue', period: month('2026-12'), group_by: 'product_category' },
  {
    books: measure(12_480_310),
    games: measure(9_215_470),
    stationery: measure(2_318_900),
    music: measure(4_102_660),
  },
)

const monthly = metricResult(
  {
    metric: 'gross_revenue',
    period: { from: '2026-01-15', to: '2026-12-31' },
    group_by: 'month',
  },
  Object.fromEntries(
    [6.1, 11.4, 11.8, 12.6, 14.2, 21.9, 22.4, 23.1, 22.8, 26.3, 38.7, 33.9].map((value, index) => [
      `2026-${String(index + 1).padStart(2, '0')}-01`,
      measure(value * 1_000_000 + index * 137),
    ]),
  ),
)

/** Seven days, one of them without any attempt. */
const daily = metricResult(
  {
    metric: 'approval_rate',
    period: { from: '2026-06-01', to: '2026-06-07' },
    group_by: 'day',
    filters: { payment_method: 'boleto' },
  },
  {
    '2026-06-01': measure(0.75, 12),
    '2026-06-02': measure(0.6667, 9),
    '2026-06-03': measure(0.8, 10),
    '2026-06-04': measure(null, 0),
    '2026-06-05': measure(0.7143, 14),
    '2026-06-06': measure(0.625, 8),
    '2026-06-07': measure(0.7273, 11),
  },
)

const orderValue = comparisonResult(
  {
    metric: 'average_order_value',
    first_period: month('2026-09'),
    second_period: month('2026-10'),
    group_by: 'product_category',
  },
  {
    camping: [measure(61_240.4, 441), measure(60_910.2, 458)],
    cycling: [measure(118_530.7, 302), measure(226_410.1, 297)],
    running: [measure(38_020.9, 530), measure(38_450.3, 541)],
    climbing: [measure(52_310.5, 214), measure(51_870.8, 220)],
  },
  false,
)

const synthetic = (
  id: string,
  store: StoreId,
  language: Language,
  question: string,
  events: AnswerEvent[],
): SyntheticAnswer => ({ sample: { id, store, language, question }, events })

export const SYNTHETIC_ANSWERS: SyntheticAnswer[] = [
  synthetic(
    'card-drop-en',
    'aurora',
    'en',
    'Which payment methods drove the change in revenue in March 2026?',
    cardDrop('en'),
  ),
  synthetic(
    'card-drop-pt',
    'aurora',
    'pt',
    'Quais formas de pagamento puxaram a mudança da receita em março de 2026?',
    cardDrop('pt'),
  ),
  synthetic('partly', 'aurora', 'en', 'Which category sold the most last month, and why?', [
    ...finished('r1', categories),
    answer(
      [
        text`Books had the highest gross revenue, ${['r1.books', formatValue('gross_revenue', 12_480_310, 'en')]}, of a total of ${['r1.total', formatValue('gross_revenue', categories.total.value, 'en')]}.`,
        text`The catalog has amounts and rates, but not the reasons behind them.`,
      ],
      { outcome: 'partly_answered', suggested_metrics: ['average_order_value'] },
    ),
  ]),
  synthetic('declined', 'aurora', 'en', 'How much will revenue grow next year?', [
    answer(
      [
        text`Forecasts are outside the catalog. The data covers ${['dataset.range', 'January 1, 2025 – December 31, 2026']}.`,
      ],
      {
        outcome: 'declined',
        suggested_metrics: ['gross_revenue', 'net_revenue', 'average_order_value'],
      },
    ),
  ]),
  synthetic('number-check', 'boreal', 'en', 'How did sales go last month?', [
    ...finished(
      'r1',
      metricResult({ metric: 'net_revenue', period: month('2026-12') }, measure(18_204_115)),
    ),
    { type: 'no_answer', reason: 'number_check_failed' },
  ]),
  synthetic('step-limit', 'boreal', 'en', 'Compare every metric with every month of last year', [
    { type: 'step_failed', step: 'r1', reason: 'refused', message: 'period: too long' },
    {
      type: 'step_started',
      step: 'r2',
      request: {
        tool: 'query_metric',
        arguments: {
          metric: 'refunds',
          period: { from: '2025-01-01', to: '2026-12-31' },
          group_by: 'product_category',
        },
      },
    },
    { type: 'step_failed', step: 'r2', reason: 'timeout', message: 'statement timeout' },
    ...finished(
      'r3',
      metricResult(
        {
          metric: 'net_revenue',
          period: month('2026-09'),
          group_by: 'product_category',
          filters: { sales_channel: 'website' },
        },
        {
          furniture: measure(-3_120_440),
          decoration: measure(2_840_150),
          kitchen: measure(4_411_980),
          lighting: measure(1_902_300),
        },
      ),
    ),
    { type: 'no_answer', reason: 'step_limit' },
  ]),
  // Every form of chart, to look at them together.
  synthetic('charts', 'cedro', 'en', 'How did revenue, approvals and order value change?', [
    ...finished('r1', monthly),
    ...finished('r2', daily),
    ...finished('r3', orderValue),
    answer([
      text`In ${['r1.2026-11-01.label', 'November 2026']}, gross revenue reached ${['r1.2026-11-01', formatValue('gross_revenue', 38_701_370, 'en')]}, the highest value of the period.`,
      text`The average order value of all categories had ${['r3.total.change', formatChange('average_order_value', orderValue.total, 'en')]}.`,
    ]),
  ]),
  synthetic('model-down', 'boreal', 'en', 'Did refunds change in August 2026?', [
    { type: 'error', code: 'model_unavailable' },
  ]),
]

/** The complete events of an answer, as a file of the demo or the API would give them. */
export function eventsOf(id: string, recordedOn: string | null = '2026-12-31'): AnswerEvent[] {
  const found = SYNTHETIC_ANSWERS.find(({ sample }) => sample.id === id)
  if (!found) throw new Error(`There is no synthetic answer "${id}"`)
  const { store, language, question } = found.sample
  const started: AnswerEvent = {
    type: 'started',
    question_id: 'synthetic-question',
    store,
    question,
    language,
    model: MODEL,
    recorded_on: recordedOn,
  }
  const failed = found.events.at(-1)?.type === 'error'
  return [started, ...found.events, ...(failed ? [] : [{ type: 'done' } as const])]
}
