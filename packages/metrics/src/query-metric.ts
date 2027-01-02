import {
  type ExecutedQuery,
  type Filters,
  METRICS,
  type Measure,
  type MetricId,
  type MetricRequest,
  type MetricResult,
  type Period,
  type StoreId,
} from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import type { Kysely, Transaction } from 'kysely'
import { buildQuery, type QueryRow } from './build-query.ts'
import { expectedSegments } from './segments.ts'
import {
  checkFilters,
  checkPeriod,
  daysIn,
  InvalidRequestError,
  MAX_DAILY_GROUPS,
} from './validate.ts'
import { withStore } from './with-store.ts'

export interface QueryOptions {
  /** Cancels the query in the database too, for example when the visitor leaves. */
  signal?: AbortSignal | undefined
}

/** Calculates one metric for a period, with its segments when a grouping is asked for. */
export async function queryMetric(
  db: Kysely<Database>,
  storeId: StoreId,
  request: MetricRequest,
  options: QueryOptions = {},
): Promise<MetricResult> {
  checkPeriod(request.period)
  checkFilters(storeId, request.filters)
  if (request.group_by === 'day' && daysIn(request.period) > MAX_DAILY_GROUPS) {
    throw new InvalidRequestError(
      `Grouping by day accepts up to ${MAX_DAILY_GROUPS} days. Group by week or month instead.`,
    )
  }
  const { segments, total, query } = await withStore(db, storeId, (transaction) =>
    measure(transaction, storeId, request, options),
  )
  return { kind: 'metric', request, total, segments, queries: [query] }
}

/** What `measure` needs to know. Comparisons call it once for each period. */
interface MeasureRequest {
  metric: MetricId
  period: Period
  group_by?: MetricRequest['group_by']
  filters?: Filters | undefined
}

/** Runs the query of a metric, in a transaction that already has the store selected. */
export async function measure(
  transaction: Transaction<Database>,
  storeId: StoreId,
  { metric, period, group_by, filters }: MeasureRequest,
  { signal }: QueryOptions,
): Promise<{
  total: Measure
  segments: { key: string; measure: Measure }[]
  query: ExecutedQuery
}> {
  const built = buildQuery(metric, period, group_by, filters)
  const compiled = built.compile(transaction)
  const { rows } = await built.execute(transaction, {
    signal,
    inflightQueryAbortStrategy: 'cancel query',
  })

  const rowsByKey = Map.groupBy(rows, (row) => row.key)
  const segments = group_by
    ? expectedSegments(storeId, group_by, period, filters).map((key) => ({
        key,
        measure: toMeasure(metric, rowsByKey.get(key) ?? []),
      }))
    : []
  return {
    total: toMeasure(metric, rows),
    segments,
    query: { sql: compiled.sql, parameters: compiled.parameters.map(String) },
  }
}

/**
 * Turns groups into one value.
 *
 * For ratios, the parts are added before dividing. The average of the rates of each group
 * would give the same weight to a group with two attempts and to one with two thousand.
 */
function toMeasure(metric: MetricId, rows: readonly QueryRow[]): Measure {
  const numerator = rows.reduce((sum, row) => sum + row.numerator, 0)
  if (METRICS[metric].additive) return { value: numerator, volume: null }

  const denominator = rows.reduce((sum, row) => sum + (row.denominator ?? 0), 0)
  // Without attempts or orders there is no rate. Zero would mean that all of them failed.
  return { value: denominator === 0 ? null : numerator / denominator, volume: denominator }
}
