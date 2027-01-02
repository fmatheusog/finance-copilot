import {
  type Change,
  type ComparisonRequest,
  type ComparisonResult,
  METRICS,
  type Measure,
  type StoreId,
} from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import type { Kysely } from 'kysely'
import { measure, type QueryOptions } from './query-metric.ts'
import { checkFilters, checkPeriod, daysIn, InvalidRequestError } from './validate.ts'
import { withStore } from './with-store.ts'

/**
 * Compares a metric between two periods and calculates what changed in each segment.
 *
 * The calculation is done here because the model must never do arithmetic: it makes
 * mistakes that look right.
 */
export async function comparePeriods(
  db: Kysely<Database>,
  storeId: StoreId,
  request: ComparisonRequest,
  options: QueryOptions = {},
): Promise<ComparisonResult> {
  const { metric, first_period, second_period, group_by, filters } = request
  checkPeriod(first_period)
  checkPeriod(second_period)
  // In the wrong order, a rise would be described as a fall.
  if (second_period.from < first_period.from) {
    throw new InvalidRequestError('first_period must be the earlier one. Swap the two periods.')
  }
  checkFilters(storeId, filters)

  // The same transaction for both. They share a connection, so they run one after the other.
  const [first, second] = await withStore(db, storeId, async (transaction) => {
    const shared = { metric, group_by, filters }
    return [
      await measure(transaction, storeId, { ...shared, period: first_period }, options),
      await measure(transaction, storeId, { ...shared, period: second_period }, options),
    ] as const
  })

  const { unit, additive } = METRICS[metric]
  // Both lists have every expected segment in the same order, also the ones without sales.
  const segments = first.segments.map(({ key, measure: before }, index) => {
    const after = second.segments[index]
    if (after?.key !== key) throw new Error(`Segment ${key} is missing from the second period`)
    return { key, change: toChange(before, after.measure, unit) }
  })
  // The segment that changed the most explains most of a sum, in either direction. For
  // rates, the order would suggest an explanation that the numbers do not support.
  if (additive) {
    segments.sort((a, b) => Math.abs(b.change.difference ?? 0) - Math.abs(a.change.difference ?? 0))
  }

  return {
    kind: 'comparison',
    request,
    same_length: daysIn(first_period) === daysIn(second_period),
    total: toChange(first.total, second.total, unit),
    segments,
    queries: [first.query, second.query],
  }
}

/** Calculates a difference, leaving it empty when one of the sides has no value. */
function toChange(first: Measure, second: Measure, unit: 'money' | 'percent'): Change {
  const difference =
    first.value === null || second.value === null ? null : second.value - first.value
  // From zero or from a negative value, a percentage has no useful meaning.
  const comparable = unit === 'money' && first.value !== null && first.value > 0
  return {
    first,
    second,
    difference,
    relative_change:
      comparable && difference !== null ? difference / (first.value as number) : null,
  }
}
