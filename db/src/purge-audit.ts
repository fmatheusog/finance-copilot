import { type Kysely, sql } from 'kysely'
import type { Database } from './schema.ts'

/** How long a question stays in the audit log. The page must tell visitors the same number. */
export const AUDIT_DAYS = 30

/**
 * Deletes old audit entries and returns how many there were.
 *
 * It needs the owner role. The API only has the audit role, which cannot delete, so a
 * compromised API cannot erase its own trail.
 */
export async function purgeAudit(owner: Kysely<Database>): Promise<number> {
  const { numDeletedRows } = await owner
    .deleteFrom('audit.questions')
    .where('asked_at', '<', sql<Date>`now() - make_interval(days => ${AUDIT_DAYS})`)
    .executeTakeFirst()
  return Number(numDeletedRows)
}
