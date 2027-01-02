/**
 * The only access to the data of the stores.
 *
 * `withStore` is deliberately not exported: other packages ask for metrics and cannot run
 * their own queries.
 */
export { comparePeriods } from './compare-periods.ts'
export { type QueryOptions, queryMetric } from './query-metric.ts'
export { listStores } from './stores.ts'
export { InvalidRequestError } from './validate.ts'
export { QueryTimeoutError } from './with-store.ts'
