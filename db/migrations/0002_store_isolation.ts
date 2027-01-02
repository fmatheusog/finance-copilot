import { type Kysely, sql } from 'kysely'

/**
 * Isolation between stores, enforced by the database (ADR 0003).
 *
 * A query sees only the rows of the store selected in its transaction. Without a
 * selected store it sees nothing, so forgetting to select one cannot expose data.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  for (const table of ['orders', 'payments', 'refunds']) {
    const name = sql.table(`shop.${table}`)
    await sql`ALTER TABLE ${name} ENABLE ROW LEVEL SECURITY`.execute(db)

    // Without FORCE, the owner of the table would ignore the policy.
    await sql`ALTER TABLE ${name} FORCE ROW LEVEL SECURITY`.execute(db)

    // The setting can be missing (null) or, on a connection that was used before,
    // empty. NULLIF treats both as "no store", and comparing with null is never true. The
    // rule then does not depend on no store ever having an empty identifier.
    // WITH CHECK applies the same rule to inserted rows, when the dataset is loaded.
    await sql`
      CREATE POLICY selected_store ON ${name}
        USING (store_id = NULLIF(current_setting('app.store_id', true), ''))
        WITH CHECK (store_id = NULLIF(current_setting('app.store_id', true), ''))`.execute(db)
  }

  // The store list has no policy: it is read to choose a store, before one is selected.
  await sql`GRANT USAGE ON SCHEMA shop TO copilot_query`.execute(db)
  await sql`
    GRANT SELECT ON shop.stores, shop.orders, shop.payments, shop.refunds
      TO copilot_query`.execute(db)
}
