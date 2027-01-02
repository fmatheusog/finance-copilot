import type { StoreId } from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import { selectStore } from '@finance-copilot/db/select-store'
import type { Kysely, Transaction } from 'kysely'

/**
 * Runs queries that can only see one store.
 *
 * Every query about store data goes through here. The store is selected at the start of a
 * transaction, and the database hides the rows of all the others (ADR 0003). The
 * transaction is read-only, which the role already guarantees: if someone connects with
 * the wrong role by mistake, writing still fails.
 */
export function withStore<Result>(
  db: Kysely<Database>,
  storeId: StoreId,
  run: (transaction: Transaction<Database>) => Promise<Result>,
): Promise<Result> {
  return db
    .transaction()
    .setAccessMode('read only')
    .execute(async (transaction) => {
      await selectStore(transaction, storeId)
      return run(transaction)
    })
}
