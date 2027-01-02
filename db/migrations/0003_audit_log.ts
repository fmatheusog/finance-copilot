import { type Kysely, sql } from 'kysely'

/**
 * Record of every question and of what the assistant did to answer it.
 *
 * The API can add entries and cannot read, change or delete them. If the API is
 * compromised, the questions of other visitors stay protected. Deleting entries older
 * than 30 days is done by a command that runs as the owner.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE SCHEMA audit`.execute(db)

  // The API creates the identifier, because returning a generated one from INSERT
  // would require permission to read.
  await sql`
    CREATE TABLE audit.questions (
      id uuid PRIMARY KEY,
      asked_at timestamptz NOT NULL DEFAULT now(),
      store_id text NOT NULL,
      language text NOT NULL,
      question text NOT NULL,
      outcome text NOT NULL,
      tool_calls jsonb NOT NULL,
      model text NOT NULL,
      duration_ms integer NOT NULL,
      input_tokens integer NOT NULL,
      output_tokens integer NOT NULL
    )`.execute(db)

  // Used to delete old entries.
  await sql`CREATE INDEX questions_by_time ON audit.questions (asked_at)`.execute(db)

  await sql`GRANT USAGE ON SCHEMA audit TO copilot_audit`.execute(db)
  await sql`GRANT INSERT ON audit.questions TO copilot_audit`.execute(db)
}
