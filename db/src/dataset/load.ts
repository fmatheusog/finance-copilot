/**
 * Loads the fictional dataset into the database.
 *
 * It can run at every start: when the database already has this exact version, nothing
 * happens. When the generator changed, the old rows are replaced.
 */
import { type Kysely, sql } from 'kysely'
import type { Database } from '../schema.ts'
import { selectStore } from '../select-store.ts'
import type { Dataset, StoreRows } from './generate.ts'

/** Returns false if the same dataset was already there. Must run as the owner role. */
export async function loadDataset(owner: Kysely<Database>, dataset: Dataset): Promise<boolean> {
  const current = await owner.selectFrom('shop.dataset').select('version').executeTakeFirst()
  if (current?.version === dataset.version) return false

  // One transaction for everything, so that a failure leaves the database as it was. It is
  // meant to run before the API starts: TRUNCATE makes queries wait, and one that had
  // already started could find the tables empty.
  await owner.transaction().execute(async (transaction) => {
    // TRUNCATE ignores isolation policies, which DELETE would apply one store at a time.
    await sql`
      TRUNCATE shop.stores, shop.orders, shop.payments, shop.refunds, shop.dataset
    `.execute(transaction)

    for (const store of dataset.stores) {
      await transaction
        .insertInto('shop.stores')
        .values({ id: store.id, name: store.name, description: store.description })
        .execute()
      // The policy only accepts rows of the selected store, also from the owner.
      await selectStore(transaction, store.id)
      await insertRows(transaction, store)
    }
    await transaction.insertInto('shop.dataset').values({ version: dataset.version }).execute()
  })
  // Updates the statistics that PostgreSQL uses to plan queries.
  await sql`ANALYZE shop.orders, shop.payments, shop.refunds`.execute(owner)
  return true
}

/**
 * Inserts all rows of a store with one statement per table.
 *
 * Each column is sent as an array and `unnest` turns them back into rows. One INSERT per
 * row would take minutes, and a list of values has a limit of 65,535 parameters.
 */
async function insertRows(db: Kysely<Database>, store: StoreRows): Promise<void> {
  const { orders, payments, refunds } = store
  await sql`
    INSERT INTO shop.orders (store_id, id, channel, category)
    SELECT ${store.id}, * FROM unnest(
      ${orders.map((row) => row.id)}::int[],
      ${orders.map((row) => row.channel)}::text[],
      ${orders.map((row) => row.category)}::text[]
    )`.execute(db)
  await sql`
    INSERT INTO shop.payments (store_id, id, order_id, paid_on, method, status, amount_cents)
    SELECT ${store.id}, * FROM unnest(
      ${payments.map((row) => row.id)}::int[],
      ${payments.map((row) => row.orderId)}::int[],
      ${payments.map((row) => row.paidOn)}::date[],
      ${payments.map((row) => row.method)}::text[],
      ${payments.map((row) => row.status)}::text[],
      ${payments.map((row) => row.cents)}::int[]
    )`.execute(db)
  await sql`
    INSERT INTO shop.refunds (store_id, id, payment_id, refunded_on, amount_cents)
    SELECT ${store.id}, * FROM unnest(
      ${refunds.map((row) => row.id)}::int[],
      ${refunds.map((row) => row.paymentId)}::int[],
      ${refunds.map((row) => row.refundedOn)}::date[],
      ${refunds.map((row) => row.cents)}::int[]
    )`.execute(db)
}
