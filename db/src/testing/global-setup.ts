/**
 * Prepares the test database once, before the tests that need PostgreSQL.
 *
 * It starts from nothing each time, so every run also proves that the migrations work on
 * an empty database. Tests must not change these rows, because files run at the same time.
 */
import { sql } from 'kysely'
import { connect } from '../connection.ts'
import { loadFixture } from './fixture.ts'
import { resetDatabase, testDatabaseUrl } from './index.ts'

/** Keeps another test invocation from resetting the fixture while it is in use. */
export default async function setup(): Promise<() => Promise<void>> {
  const owner = connect(testDatabaseUrl('owner'), { maxConnections: 1 })
  // The lock belongs to the PostgreSQL session. Keep the same connection through teardown.
  const lock = connect(testDatabaseUrl('owner'), { maxConnections: 1, idleTimeoutMillis: 0 })
  try {
    await sql`SELECT pg_advisory_lock(4132, 1)`.execute(lock)
    await resetDatabase(owner)
    await loadFixture(owner)
  } catch (error) {
    await lock.destroy()
    throw error
  } finally {
    await owner.destroy()
  }
  return () => lock.destroy()
}
