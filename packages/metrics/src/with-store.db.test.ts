/** What happens to a query that takes too long or that nobody is waiting for any more. */
import { connect } from '@finance-copilot/db'
import { testDatabaseUrl } from '@finance-copilot/db/testing'
import { sql } from 'kysely'
import { afterAll, expect, it } from 'vitest'
import { QueryTimeoutError, withStore } from './with-store.ts'

const db = connect(testDatabaseUrl('query'))
afterAll(() => db.destroy())

it('gives a slow query its own error, so that the visitor can be told what to do', async () => {
  const slow = withStore(db, 'aurora', async (transaction) => {
    // The role allows 3 seconds. A shorter limit makes the test fast.
    await sql`SET LOCAL statement_timeout = '50ms'`.execute(transaction)
    await sql`SELECT pg_sleep(5)`.execute(transaction)
  })
  await expect(slow).rejects.toThrow(QueryTimeoutError)
})

it('cancels the query in the database when the visitor leaves', async () => {
  const controller = new AbortController()
  const marker = 'canceled-by-test'
  const slow = withStore(db, 'aurora', (transaction) =>
    sql`SELECT pg_sleep(2), ${sql.lit(marker)}`.execute(transaction, {
      signal: controller.signal,
      inflightQueryAbortStrategy: 'cancel query',
    }),
  )
  const running = async () => {
    const { rows } = await sql`
      SELECT 1 FROM pg_stat_activity
      WHERE state = 'active' AND query LIKE ${`%${marker}%`} AND pid <> pg_backend_pid()
    `.execute(db)
    return rows.length
  }
  await expect.poll(running).toBe(1)

  controller.abort()
  const error = await slow.catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(Error)
  // Otherwise the page would ask for a shorter period after the visitor had left.
  expect(error).not.toBeInstanceOf(QueryTimeoutError)
  // Well before the 2 seconds that the query would take by itself.
  await expect.poll(running, { timeout: 500 }).toBe(0)
})
