/** Applies the migrations. Used by the command line, by the containers and by the tests. */
import type { Kysely } from 'kysely'
import { type Migration, Migrator } from 'kysely/migration'
import * as storeTables from '../migrations/0001_store_tables.ts'
import * as isolation from '../migrations/0002_store_isolation.ts'
import * as auditLog from '../migrations/0003_audit_log.ts'
import * as datasetVersion from '../migrations/0004_dataset_version.ts'
import type { Database } from './schema.ts'

/**
 * Migrations in the order they run. The list is explicit, instead of reading the
 * folder, so that the order is visible and a missing file is a type error.
 */
const migrations: Record<string, Migration> = {
  '0001_store_tables': storeTables,
  '0002_store_isolation': isolation,
  '0003_audit_log': auditLog,
  '0004_dataset_version': datasetVersion,
}

/**
 * Runs the migrations that are still missing and returns their names.
 *
 * Kysely takes a lock in the database, so two processes starting together do not run
 * the same migration twice. All of them run in one transaction: either everything is
 * applied or nothing is.
 */
export async function migrateToLatest(owner: Kysely<Database>): Promise<string[]> {
  const migrator = new Migrator({
    db: owner,
    provider: { getMigrations: async () => migrations },
    // A separate schema keeps the history away from the roles used by the API.
    migrationTableSchema: 'migrations',
  })
  const { error, results } = await migrator.migrateToLatest()
  // Kysely returns the error instead of throwing it. Ignoring it here would let the
  // system start with half of its structure.
  if (error) throw error
  return (results ?? []).map((result) => result.migrationName)
}
