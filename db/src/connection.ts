/**
 * Connections to PostgreSQL, one role at a time.
 *
 * Each part of the system asks for the role it needs, and never has access to the
 * password of another one.
 */
import { Kysely, PostgresDialect } from 'kysely'
import pg from 'pg'
import type { Database } from './schema.ts'

export type DatabaseRole = 'owner' | 'query' | 'audit'

// PostgreSQL type numbers, from the catalog table pg_type.
const DATE = 1082
const BIGINT = 20

/**
 * Converts two types differently from the driver's defaults:
 *
 * - Dates stay as `YYYY-MM-DD`. The driver would create a `Date` at midnight in the
 *   time zone of the machine, and the day could change when it is printed.
 * - Sums are `bigint`, which the driver returns as text to avoid losing precision.
 *   Amounts in cents stay far below the limit of a JavaScript number, and anything
 *   above it is an error, not a rounded value.
 */
const types: pg.CustomTypesConfig = {
  getTypeParser: (id: number, format?: 'text' | 'binary') => {
    if (id === DATE) return (value: string) => value
    if (id === BIGINT) return parseSafeInteger
    return pg.types.getTypeParser(id, format)
  },
}

function parseSafeInteger(value: string): number {
  const number = Number(value)
  if (!Number.isSafeInteger(number)) throw new Error('Integer too large to be read safely')
  return number
}

/**
 * Builds the address of a role from the environment.
 *
 * The defaults are the local ones from `compose.yaml`. In production they do not
 * work, because the Ansible playbook creates the roles with other passwords.
 */
export function databaseUrl(
  role: DatabaseRole,
  env: Record<string, string | undefined> = process.env,
): string {
  const password = env[`${role.toUpperCase()}_PASSWORD`] ?? `local-${role}`
  const host = env.DB_HOST ?? '127.0.0.1'
  const port = env.DB_PORT ?? '4132'
  const name = env.DB_NAME ?? 'copilot'
  return `postgres://copilot_${role}:${encodeURIComponent(password)}@${host}:${port}/${name}`
}

/** Opens a pool of connections. The caller must close it with `destroy()`. */
export function connect(
  url: string,
  options: { maxConnections?: number; idleTimeoutMillis?: number } = {},
): Kysely<Database> {
  const pool = new pg.Pool({
    connectionString: url,
    max: options.maxConnections ?? 10,
    idleTimeoutMillis: options.idleTimeoutMillis,
    connectionTimeoutMillis: 5_000,
    types,
  })
  // The pool keeps idle connections open. If the database restarts, the error of an idle
  // connection belongs to no query, and without a listener it would stop the process. The
  // pool replaces the connection by itself.
  pool.on('error', (error) => console.error('Idle database connection lost:', error.message))
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) })
}
