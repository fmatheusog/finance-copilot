/**
 * Proof of requirement Q1: no query can read a store other than the selected one.
 *
 * These tests connect with the same role as the API. With a superuser they would pass
 * without proving anything, because PostgreSQL does not apply policies to superusers.
 */
import type { StoreId } from '@finance-copilot/contracts'
import { connect, selectStore } from '@finance-copilot/db'
import { testDatabaseUrl } from '@finance-copilot/db/testing'
import { sql } from 'kysely'
import { afterAll, describe, expect, it } from 'vitest'
import { listStores } from './stores.ts'
import { withStore } from './with-store.ts'

const query = connect(testDatabaseUrl('query'))
// One connection, so that consecutive transactions are certain to reuse it.
const reused = connect(testDatabaseUrl('query'), { maxConnections: 1 })
const owner = connect(testDatabaseUrl('owner'), { maxConnections: 1 })
const audit = connect(testDatabaseUrl('audit'), { maxConnections: 1 })
afterAll(() => Promise.all([query, reused, owner, audit].map((db) => db.destroy())))

const STORE_TABLES = ['shop.orders', 'shop.payments', 'shop.refunds'] as const

describe('selected store', () => {
  it.each(STORE_TABLES)('shows only its own rows in %s', async (table) => {
    const visible = (store: StoreId) =>
      withStore(query, store, (transaction) =>
        transaction.selectFrom(table).select('store_id').distinct().execute(),
      )
    expect(await visible('aurora')).toEqual([{ store_id: 'aurora' }])
    expect(await visible('boreal')).toEqual([{ store_id: 'boreal' }])
    expect(await visible('cedro')).toEqual([])
  })

  it('hides other stores even when a query asks for them by name', async () => {
    const rows = await withStore(query, 'aurora', (transaction) =>
      transaction.selectFrom('shop.orders').where('store_id', '=', 'boreal').selectAll().execute(),
    )
    expect(rows).toEqual([])
  })

  it('treats the store as a value, not as SQL', async () => {
    const hostile = "aurora' OR 'a'='a" as StoreId
    const rows = await withStore(query, hostile, (transaction) =>
      transaction.selectFrom('shop.orders').selectAll().execute(),
    )
    expect(rows).toEqual([])
  })

  it('stays correct when many stores are read at the same time', async () => {
    const stores = Array.from({ length: 60 }, (_, i): StoreId => (i % 2 ? 'aurora' : 'boreal'))
    const seen = await Promise.all(
      stores.map((store) =>
        withStore(query, store, async (transaction) => {
          // Keeps the transactions open together, so that they really overlap.
          await sql`SELECT pg_sleep(0.01)`.execute(transaction)
          return transaction.selectFrom('shop.orders').select('store_id').distinct().execute()
        }),
      ),
    )
    expect(seen).toEqual(stores.map((store) => [{ store_id: store }]))
  })
})

describe('without a selected store', () => {
  it.each(STORE_TABLES)('shows nothing in %s on a new connection', async (table) => {
    expect(await query.selectFrom(table).selectAll().execute()).toEqual([])
  })

  it('shows nothing when the store is empty', async () => {
    const rows = await withStore(query, '' as StoreId, (transaction) =>
      transaction.selectFrom('shop.orders').selectAll().execute(),
    )
    expect(rows).toEqual([])
  })

  // The setting becomes empty text, instead of null, on a connection that was already used.
  // The first check shows that this situation is real, and the second that it is safe.
  it('shows nothing on a connection that read a store before', async () => {
    await withStore(reused, 'aurora', (transaction) =>
      transaction.selectFrom('shop.orders').selectAll().execute(),
    )
    const setting = await sql<{ value: string | null }>`
      SELECT current_setting('app.store_id', true) AS value`.execute(reused)
    expect(setting.rows).toEqual([{ value: '' }])
    expect(await reused.selectFrom('shop.orders').selectAll().execute()).toEqual([])
  })

  it('shows nothing after a query that failed', async () => {
    const failed = withStore(reused, 'aurora', (transaction) =>
      sql`SELECT 1 / 0`.execute(transaction),
    )
    await expect(failed).rejects.toThrow('division by zero')
    expect(await reused.selectFrom('shop.orders').selectAll().execute()).toEqual([])
  })

  it('still lists the stores, so that one can be chosen', async () => {
    expect((await listStores(query)).map((store) => store.id)).toEqual([
      'aurora',
      'boreal',
      'cedro',
    ])
  })
})

describe('roles', () => {
  it('does not let the query role write, even outside a read-only transaction', async () => {
    const write = query
      .transaction()
      .setAccessMode('read write')
      .execute(async (transaction) => {
        await selectStore(transaction, 'aurora')
        await transaction.deleteFrom('shop.refunds').execute()
      })
    await expect(write).rejects.toThrow('permission denied')
  })

  it('applies the policy to the owner of the tables', async () => {
    expect(await owner.selectFrom('shop.orders').selectAll().execute()).toEqual([])
  })

  it('does not let the owner insert a row in a store that is not selected', async () => {
    const write = owner.transaction().execute(async (transaction) => {
      await selectStore(transaction, 'aurora')
      await transaction
        .insertInto('shop.orders')
        .values({ store_id: 'boreal', id: 999, channel: 'website', category: 'books' })
        .execute()
    })
    await expect(write).rejects.toThrow('row-level security')
  })

  it('keeps the audit log out of reach of the query role', async () => {
    await expect(query.selectFrom('audit.questions').selectAll().execute()).rejects.toThrow(
      'permission denied',
    )
  })

  it('keeps store data and old audit entries out of reach of the audit role', async () => {
    for (const table of ['shop.orders', 'audit.questions'] as const) {
      await expect(audit.selectFrom(table).selectAll().execute()).rejects.toThrow(
        'permission denied',
      )
    }
  })
})

// Protects future tables: someone can create one and forget its policy, and none of the
// tests above would notice, because they only know the tables of today.
describe('PostgreSQL catalog', () => {
  it('has a forced policy on every table, except the documented ones', async () => {
    const { rows } = await sql<{ name: string }>`
      SELECT n.nspname || '.' || c.relname AS name
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relkind IN ('r', 'p')
        AND n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'
        AND NOT (c.relrowsecurity AND c.relforcerowsecurity
                 AND EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = c.oid))
      ORDER BY name`.execute(owner)
    expect(rows.map((row) => row.name)).toEqual([
      'audit.questions',
      'migrations.kysely_migration',
      'migrations.kysely_migration_lock',
      'shop.stores',
    ])
  })

  it('has no view or function that could read with the rights of its owner', async () => {
    const { rows } = await sql`
      SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relkind IN ('v', 'm') AND n.nspname IN ('shop', 'audit', 'public')
      UNION ALL
      SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname IN ('shop', 'audit', 'public')`.execute(owner)
    expect(rows).toEqual([])
  })

  it('gives no role the power to ignore policies', async () => {
    const { rows } = await sql`
      SELECT rolname FROM pg_roles
      WHERE rolname LIKE 'copilot\\_%'
        AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb)`.execute(owner)
    expect(rows).toEqual([])
  })
})
