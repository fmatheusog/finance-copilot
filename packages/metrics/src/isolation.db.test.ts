/**
 * Proof of requirement Q1: no query can read a store other than the selected one.
 *
 * These tests connect with the same role as the API. With a superuser they would pass
 * without proving anything, because PostgreSQL does not apply policies to superusers.
 */
import type { StoreId } from '@finance-copilot/contracts'
import { connect } from '@finance-copilot/db'
import { selectStore } from '@finance-copilot/db/select-store'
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
  it('shows nothing on a new connection', async () => {
    const fresh = connect(testDatabaseUrl('query'), { maxConnections: 1 })
    try {
      const setting = await sql<{ value: string | null }>`
        SELECT current_setting('app.store_id', true) AS value`.execute(fresh)
      expect(setting.rows).toEqual([{ value: null }])
      for (const table of STORE_TABLES) {
        expect(await fresh.selectFrom(table).selectAll().execute()).toEqual([])
      }
    } finally {
      await fresh.destroy()
    }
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

  // The role already cannot write. This covers the other barrier, by using a role that can.
  it('runs in a read-only transaction whatever the role is', async () => {
    const write = withStore(owner, 'aurora', (transaction) =>
      transaction.deleteFrom('shop.refunds').where('id', '=', -1).execute(),
    )
    await expect(write).rejects.toThrow('read-only transaction')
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

  it('lets the audit role add an entry, but not read it', async () => {
    const entry = {
      id: crypto.randomUUID(),
      store_id: 'aurora',
      language: 'en',
      question: 'test',
      outcome: 'answered',
      tool_calls: '[]',
      model: 'test',
      duration_ms: 1,
      input_tokens: 1,
      output_tokens: 1,
    }
    await audit.insertInto('audit.questions').values(entry).execute()
    await expect(audit.selectFrom('audit.questions').selectAll().execute()).rejects.toThrow(
      'permission denied',
    )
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
      'shop.dataset',
      'shop.stores',
    ])
  })

  // A policy can exist and still protect nothing, such as `USING (true)`. A second policy is
  // also dangerous, because PostgreSQL shows the rows accepted by any of them.
  it('has exactly one policy per store table, with the expected rule', async () => {
    const rule = "(store_id = NULLIF(current_setting('app.store_id'::text, true), ''::text))"
    const { rows } = await sql`
      SELECT schemaname || '.' || tablename AS table, cmd, roles::text, qual, with_check
      FROM pg_policies ORDER BY 1`.execute(owner)
    expect(rows).toEqual(
      STORE_TABLES.map((table) => ({
        table,
        cmd: 'ALL',
        roles: '{public}',
        qual: rule,
        with_check: rule,
      })),
    )
  })

  // Lists everything the two roles of the API can do. A wrong grant in a future migration
  // changes this list, even if no other test uses the new permission.
  it('gives each role of the API only the documented permissions', async () => {
    const { rows } = await sql<{ permission: string }>`
      SELECT r.rolname || ' ' || p.name || ' ' || n.nspname || '.' || c.relname AS permission
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      CROSS JOIN pg_roles r
      CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS p(name)
      WHERE c.relkind IN ('r', 'p', 'v', 'm')
        AND n.nspname IN ('shop', 'audit', 'migrations', 'public')
        AND r.rolname IN ('copilot_query', 'copilot_audit')
        AND has_table_privilege(r.oid, c.oid, p.name)
      ORDER BY permission`.execute(owner)
    expect(rows.map((row) => row.permission)).toEqual([
      'copilot_audit INSERT audit.questions',
      'copilot_query SELECT shop.orders',
      'copilot_query SELECT shop.payments',
      'copilot_query SELECT shop.refunds',
      'copilot_query SELECT shop.stores',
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
        AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb
             OR EXISTS (SELECT FROM pg_auth_members m WHERE m.member = pg_roles.oid))`.execute(
      owner,
    )
    expect(rows).toEqual([])
  })
})
