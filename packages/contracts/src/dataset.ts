/**
 * Facts about the fictional dataset that the whole system shares (ADR 0008).
 *
 * The dataset never changes, so "today" is its last day, and not the date of the
 * computer. Questions such as "last month" keep the same answer forever.
 */

/** First day with data, as `YYYY-MM-DD`. */
export const DATASET_START = '2025-01-01'

/** Last day with data, treated everywhere as today. */
export const TODAY = '2026-12-31'
