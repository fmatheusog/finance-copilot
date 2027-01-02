/** Support for tests that use a real database. Not used by the application. */
import { type DatabaseRole, databaseUrl } from '../connection.ts'

/**
 * Address of the test database for a role. The name is fixed here, and not read from the
 * environment, because the setup deletes everything in it.
 */
export function testDatabaseUrl(role: DatabaseRole): string {
  return databaseUrl(role, { ...process.env, DB_NAME: 'copilot_test' })
}
