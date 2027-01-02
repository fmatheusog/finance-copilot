/**
 * Database structure: migrations, connection settings and the types of each table.
 *
 * Queries about store data do not belong here. They live in `packages/metrics`,
 * which is the only place allowed to run them.
 */
export { connect, type DatabaseRole, databaseUrl } from './connection.ts'
export { migrateToLatest } from './migrate.ts'
export type { AuditTable, Database } from './schema.ts'
export { selectStore } from './select-store.ts'
