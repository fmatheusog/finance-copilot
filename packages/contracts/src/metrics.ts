/**
 * What can be asked about a store, and the format of the answers.
 *
 * The same definitions are used to describe the tools to the model, to validate what it
 * sends, and to show on screen what each number means. This keeps the three in agreement.
 */
import { type Static, Type } from 'typebox'
import { PAYMENT_METHODS, PRODUCT_CATEGORIES, SALES_CHANNELS } from './dimensions.ts'

/** Languages of the questions and answers. */
export const LANGUAGES = ['en', 'pt'] as const
export type Language = (typeof LANGUAGES)[number]

/** A text in each language. */
export type LocalizedText = Record<Language, string>

export const METRIC_IDS = [
  'gross_revenue',
  'refunds',
  'net_revenue',
  'approval_rate',
  'average_order_value',
] as const
export type MetricId = (typeof METRIC_IDS)[number]

export interface MetricDescription {
  name: LocalizedText
  definition: LocalizedText
  /** `money` is in cents. `percent` is a fraction: 0.5 is 50%. */
  unit: 'money' | 'percent'
  /**
   * Whether the segments add up to the total. Only then it makes sense to say how much
   * each one contributed to a change.
   */
  additive: boolean
}

export const METRICS: Record<MetricId, MetricDescription> = {
  gross_revenue: {
    name: { en: 'Gross revenue', pt: 'Receita bruta' },
    definition: {
      en: 'Sum of approved payments, by payment date.',
      pt: 'Soma dos pagamentos aprovados, pela data do pagamento.',
    },
    unit: 'money',
    additive: true,
  },
  refunds: {
    name: { en: 'Refunds', pt: 'Reembolsos' },
    definition: {
      en: 'Sum of amounts returned to customers, by refund date.',
      pt: 'Soma dos valores devolvidos aos clientes, pela data do reembolso.',
    },
    unit: 'money',
    additive: true,
  },
  net_revenue: {
    name: { en: 'Net revenue', pt: 'Receita líquida' },
    definition: {
      en: 'Gross revenue minus refunds. Each refund counts on its own date, not on the date of the sale.',
      pt: 'Receita bruta menos reembolsos. Cada reembolso conta na sua própria data, e não na data da venda.',
    },
    unit: 'money',
    additive: true,
  },
  approval_rate: {
    name: { en: 'Approval rate', pt: 'Taxa de aprovação' },
    definition: {
      en: 'Approved payment attempts divided by all attempts, by number of attempts and not by amount.',
      pt: 'Tentativas de pagamento aprovadas divididas por todas as tentativas, pela quantidade e não pelo valor.',
    },
    unit: 'percent',
    additive: false,
  },
  average_order_value: {
    name: { en: 'Average order value', pt: 'Ticket médio' },
    definition: {
      en: 'Gross revenue divided by the number of orders with an approved payment.',
      pt: 'Receita bruta dividida pelo número de pedidos com pagamento aprovado.',
    },
    unit: 'money',
    additive: false,
  },
}

export const DIMENSIONS = ['payment_method', 'sales_channel', 'product_category'] as const
export type Dimension = (typeof DIMENSIONS)[number]

export const TIME_GROUPS = ['day', 'week', 'month'] as const
export type TimeGroup = (typeof TIME_GROUPS)[number]

/** A period of calendar dates. Both the first and the last day are included. */
export const PeriodSchema = Type.Object(
  {
    from: Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'First day, YYYY-MM-DD' }),
    to: Type.String({
      pattern: '^\\d{4}-\\d{2}-\\d{2}$',
      description: 'Last day, included, YYYY-MM-DD',
    }),
  },
  { additionalProperties: false },
)
export type Period = Static<typeof PeriodSchema>

/** Keeps only one value of a dimension. Without a filter, all of them count. */
export const FiltersSchema = Type.Object(
  {
    payment_method: Type.Optional(Type.Enum(PAYMENT_METHODS)),
    sales_channel: Type.Optional(Type.Enum(SALES_CHANNELS)),
    // Every category of every store. Whether the store has it is checked later.
    product_category: Type.Optional(Type.Enum(Object.values(PRODUCT_CATEGORIES).flat())),
  },
  { additionalProperties: false },
)
export type Filters = Static<typeof FiltersSchema>

/**
 * Arguments of the tool `query_metric`.
 *
 * There is no store here, and extra properties are refused: the store comes from the
 * session and the model has no way to name one (ADR 0003).
 */
export const MetricRequestSchema = Type.Object(
  {
    metric: Type.Enum(METRIC_IDS),
    period: PeriodSchema,
    group_by: Type.Optional(Type.Enum([...DIMENSIONS, ...TIME_GROUPS])),
    filters: Type.Optional(FiltersSchema),
  },
  { additionalProperties: false },
)
export type MetricRequest = Static<typeof MetricRequestSchema>

/** Arguments of the tool `compare_periods`. */
export const ComparisonRequestSchema = Type.Object(
  {
    metric: Type.Enum(METRIC_IDS),
    first_period: PeriodSchema,
    second_period: PeriodSchema,
    group_by: Type.Optional(Type.Enum(DIMENSIONS)),
    filters: Type.Optional(FiltersSchema),
  },
  { additionalProperties: false },
)
export type ComparisonRequest = Static<typeof ComparisonRequestSchema>

/**
 * A calculated value.
 *
 * `value` is null when there is nothing to divide by, such as the approval rate of a day
 * without attempts. `volume` says how many attempts or orders are behind a ratio, because
 * 100% of two attempts means little. It is null for sums.
 */
export const MeasureSchema = Type.Object({
  value: Type.Union([Type.Number(), Type.Null()]),
  volume: Type.Union([Type.Number(), Type.Null()]),
})
export type Measure = Static<typeof MeasureSchema>

/** The query behind a result, exactly as it was sent to the database. */
export const ExecutedQuerySchema = Type.Object({
  sql: Type.String(),
  parameters: Type.Array(Type.String()),
})
export type ExecutedQuery = Static<typeof ExecutedQuerySchema>

/** Result of `query_metric`. `segments` is empty when the question has no grouping. */
export const MetricResultSchema = Type.Object({
  kind: Type.Literal('metric'),
  request: MetricRequestSchema,
  total: MeasureSchema,
  segments: Type.Array(Type.Object({ key: Type.String(), measure: MeasureSchema })),
  queries: Type.Array(ExecutedQuerySchema),
})
export type MetricResult = Static<typeof MetricResultSchema>

/**
 * A value in two periods.
 *
 * `difference` is the second minus the first: cents for money, and a fraction for rates,
 * where 0.05 means five percentage points. `relative_change` is that difference divided by
 * the first value, and is null for rates, where "percent of a percent" confuses readers.
 */
export const ChangeSchema = Type.Object({
  first: MeasureSchema,
  second: MeasureSchema,
  difference: Type.Union([Type.Number(), Type.Null()]),
  relative_change: Type.Union([Type.Number(), Type.Null()]),
})
export type Change = Static<typeof ChangeSchema>

/** Result of `compare_periods`. */
export const ComparisonResultSchema = Type.Object({
  kind: Type.Literal('comparison'),
  request: ComparisonRequestSchema,
  /** False when one period has more days, which makes sums hard to compare. */
  same_length: Type.Boolean(),
  total: ChangeSchema,
  /** For sums, ordered from the largest change to the smallest. */
  segments: Type.Array(Type.Object({ key: Type.String(), change: ChangeSchema })),
  queries: Type.Array(ExecutedQuerySchema),
})
export type ComparisonResult = Static<typeof ComparisonResultSchema>
