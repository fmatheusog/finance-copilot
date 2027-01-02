/**
 * The audit log: what was asked, what the assistant did and how it ended.
 *
 * Each question that starts creates one entry, also when it fails or the visitor leaves.
 */
import type { ModelProvider } from '@finance-copilot/agent'
import type { AnswerEvent, Language, StoreId } from '@finance-copilot/contracts'
import type { AuditTable, Database } from '@finance-copilot/db'
import type { Insertable, Kysely } from 'kysely'

export type AuditEntry = Insertable<AuditTable>

/** Collects, while an answer is produced, what will be written at the end. */
export class AnswerRecord {
  readonly #startedAt = performance.now()
  readonly #calls: object[] = []
  #outcome = 'canceled'
  #inputTokens = 0
  #outputTokens = 0

  /** Takes note of an event. The last one that defines the outcome wins. */
  observe(event: AnswerEvent): void {
    switch (event.type) {
      case 'step_started':
        this.#calls.push({ step: event.step, ...event.request })
        break
      case 'step_failed':
        this.#calls.push({ step: event.step, failed: event.reason, message: event.message })
        break
      case 'answer':
        this.#outcome = event.outcome
        break
      case 'no_answer':
        this.#outcome = event.reason
        break
      case 'error':
        this.#outcome = event.code
        break
    }
  }

  /** Wraps a provider to add up the tokens of each call. */
  countTokens(provider: ModelProvider): ModelProvider {
    return {
      model: provider.model,
      next: async (request, signal) => {
        const turn = await provider.next(request, signal)
        this.#inputTokens += turn.usage.inputTokens
        this.#outputTokens += turn.usage.outputTokens
        return turn
      },
    }
  }

  toEntry(question: {
    id: string
    store_id: StoreId
    language: Language
    question: string
    model: string
  }): AuditEntry {
    return {
      ...question,
      outcome: this.#outcome,
      tool_calls: JSON.stringify(this.#calls),
      duration_ms: Math.round(performance.now() - this.#startedAt),
      input_tokens: this.#inputTokens,
      output_tokens: this.#outputTokens,
    }
  }
}

/** Writes an entry with the audit role, which can add entries and cannot read them. */
export async function saveEntry(audit: Kysely<Database>, entry: AuditEntry): Promise<void> {
  await audit.insertInto('audit.questions').values(entry).execute()
}
