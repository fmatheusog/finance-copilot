import { sql, type Transaction } from 'kysely'
import type { Database } from './schema.ts'

/**
 * Selects the store for the rest of the transaction.
 *
 * The third argument of `set_config` makes the choice end with the transaction. This is
 * why the function only accepts a transaction: on a loose connection, the choice would
 * stay in the pool and the next request could read the wrong store.
 */
export async function selectStore(
  transaction: Transaction<Database>,
  storeId: string,
): Promise<void> {
  await sql`SELECT set_config('app.store_id', ${storeId}, true)`.execute(transaction)
}
