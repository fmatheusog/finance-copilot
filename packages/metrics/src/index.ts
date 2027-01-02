/**
 * The only access to the data of the stores.
 *
 * `withStore` is deliberately not exported: other packages ask for metrics and cannot run
 * their own queries.
 */
export { listStores } from './stores.ts'
