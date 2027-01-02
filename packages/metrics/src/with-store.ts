import type { StoreId } from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import { selectStore } from '@finance-copilot/db/select-store'
import type { Kysely, Transaction } from 'kysely'

/** The query passed the time limit of its role. A shorter period may work. */
export class QueryTimeoutError extends Error {
  override name = 'QueryTimeoutError'
}

/** Code that PostgreSQL uses for a canceled statement, by the time limit or on request. */
const QUERY_CANCELED = '57014'

/**
 * Runs queries that can only see one store.
 *
 * Every query about store data goes through here. The store is selected at the start of a
 * transaction, and the database hides the rows of all the others (ADR 0003). The
 * transaction is read-only, which the role already guarantees: if someone connects with
 * the wrong role by mistake, writing still fails.
 */
export async function withStore<Result>(
  db: Kysely<Database>,
  storeId: StoreId,
  run: (transaction: Transaction<Database>) => Promise<Result>,
): Promise<Result> {
  try {
    return await db
      .transaction()
      .setAccessMode('read only')
      .execute(async (transaction) => {
        await selectStore(transaction, storeId)
        return run(transaction)
      })
  } catch (error) {
    // When the visitor leaves, Kysely reports the cancellation with an error of its own, so
    // this code only arrives here when the time limit was reached.
    if (error instanceof Error && 'code' in error && error.code === QUERY_CANCELED) {
      throw new QueryTimeoutError('The query took too long', { cause: error })
    }
    throw error
  }
}
