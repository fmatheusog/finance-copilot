import type { Store } from '@finance-copilot/contracts'
import { isStoreId } from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import type { Kysely } from 'kysely'

/** Lists the stores a visitor can choose. This is the one query without a selected store. */
export async function listStores(db: Kysely<Database>): Promise<Store[]> {
  const rows = await db.selectFrom('shop.stores').selectAll().orderBy('id').execute()
  // The database accepts any text as identifier. Only the stores known by the code are
  // useful here, and the check also gives the value its precise type.
  return rows.flatMap((row) => (isStoreId(row.id) ? [{ ...row, id: row.id }] : []))
}
