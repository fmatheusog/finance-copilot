/**
 * Prepares the test database once, before the tests that need PostgreSQL.
 *
 * It starts from nothing each time, so every run also proves that the migrations work on
 * an empty database. Tests must not change these rows, because files run at the same time.
 */
import { connect } from '../connection.ts'
import { loadFixture } from './fixture.ts'
import { resetDatabase, testDatabaseUrl } from './index.ts'

export default async function setup(): Promise<void> {
  const owner = connect(testDatabaseUrl('owner'), { maxConnections: 1 })
  try {
    await resetDatabase(owner)
    await loadFixture(owner)
  } finally {
    await owner.destroy()
  }
}
