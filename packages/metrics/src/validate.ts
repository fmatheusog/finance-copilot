/**
 * Rules that a schema cannot express, checked before a query is built.
 *
 * The messages are written for the model: they say what is wrong and what would be
 * accepted, so that it can correct the request in the next step.
 */
import {
  DATASET_START,
  type Filters,
  type Period,
  PRODUCT_CATEGORIES,
  type StoreId,
  TODAY,
} from '@finance-copilot/contracts'

/** A request that is well formed but cannot be answered. Not a failure of the system. */
export class InvalidRequestError extends Error {
  override name = 'InvalidRequestError'
}

/** Daily results are limited so that a chart stays readable and an answer stays small. */
export const MAX_DAILY_GROUPS = 92

/** Checks that a period exists in the calendar and is inside the dataset. */
export function checkPeriod({ from, to }: Period): void {
  for (const day of [from, to]) {
    if (!isCalendarDate(day)) throw new InvalidRequestError(`${day} is not a valid date.`)
  }
  if (from > to) {
    throw new InvalidRequestError(`The period starts on ${from}, after its end on ${to}.`)
  }
  // Part of the period outside the dataset is also refused. Answering with less data than
  // was asked for would look like a drop in sales.
  if (from < DATASET_START || to > TODAY) {
    throw new InvalidRequestError(
      `There is only data from ${DATASET_START} to ${TODAY}. Use a period inside this range.`,
    )
  }
}

/** Checks the category against the store, because each one sells different things. */
export function checkFilters(storeId: StoreId, filters: Filters | undefined): void {
  const category = filters?.product_category
  const available: readonly string[] = PRODUCT_CATEGORIES[storeId]
  if (category && !available.includes(category)) {
    throw new InvalidRequestError(
      `This store does not sell ${category}. Its categories are ${available.join(', ')}.`,
    )
  }
}

/** Number of days in a period, counting the first and the last. */
export function daysIn({ from, to }: Period): number {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1
}

/** `Date` accepts February 30 and moves it to March, so the result is compared back. */
function isCalendarDate(day: string): boolean {
  const date = new Date(`${day}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day
}
