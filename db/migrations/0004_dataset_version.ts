import { type Kysely, sql } from 'kysely'

/**
 * Remembers which version of the fictional dataset is loaded.
 *
 * Without it, someone who updates the code would keep the old rows, and the evaluation
 * would compare answers with data that no longer matches. Only the owner reads it.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE TABLE shop.dataset (version text PRIMARY KEY)`.execute(db)
}
