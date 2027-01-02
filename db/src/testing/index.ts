/** Support for tests that use a real database. Not used by the application. */
import { type Kysely, sql } from 'kysely'
import { type DatabaseRole, databaseUrl } from '../connection.ts'
import { migrateToLatest } from '../migrate.ts'
import type { Database } from '../schema.ts'

/**
 * Address of a test database for a role. The names are fixed here, and not read from the
 * environment, because the tests delete everything in them.
 *
 * `copilot_test` has the fixture and is shared, so tests only read its store data.
 * `copilot_load_test` belongs to the test that replaces whole datasets.
 */
export function testDatabaseUrl(
  role: DatabaseRole,
  name: 'copilot_test' | 'copilot_load_test' = 'copilot_test',
): string {
  return databaseUrl(role, { ...process.env, DB_NAME: name })
}

/** Deletes everything and applies the migrations again, as on a first installation. */
export async function resetDatabase(owner: Kysely<Database>): Promise<void> {
  for (const schema of ['shop', 'audit', 'migrations']) {
    await sql`DROP SCHEMA IF EXISTS ${sql.id(schema)} CASCADE`.execute(owner)
  }
  await migrateToLatest(owner)
}
