/**
 * The audit log: what was asked, what the assistant did and how it ended.
 *
 * Each question that starts creates one entry, also when it fails or the visitor leaves.
 */
import type { Language, StoreId } from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import type { Kysely } from 'kysely'
import type { AnswerRecord } from './answer-record.ts'

interface AuditedQuestion {
  id: string
  store: StoreId
  language: Language
  question: string
  model: string
}

/** Writes an entry with the audit role, which can add entries and cannot read them. */
export async function saveEntry(
  audit: Kysely<Database>,
  { store, ...question }: AuditedQuestion,
  record: AnswerRecord,
): Promise<void> {
  await audit
    .insertInto('audit.questions')
    .values({
      ...question,
      store_id: store,
      outcome: record.outcome,
      tool_calls: JSON.stringify(record.steps),
      duration_ms: record.durationMs,
      input_tokens: record.inputTokens,
      output_tokens: record.outputTokens,
    })
    .execute()
}
