import { answerQuestion, type ModelProvider } from '@finance-copilot/agent'
import type { AnswerEvent, Store } from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import { listStores } from '@finance-copilot/metrics'
import type { Kysely } from 'kysely'
import type { Case } from './cases.ts'

/**
 * Asks one question to the real agent and returns everything a visitor would receive.
 *
 * The live run, the replay and the demo all use it, so they can only differ in the model.
 * The identifier is fixed because it ends up in files that are compared.
 */
export async function runCase(
  db: Kysely<Database>,
  provider: ModelProvider,
  { id, store, question, language }: Case,
  recordedOn: string | null,
): Promise<AnswerEvent[]> {
  const input = {
    questionId: id,
    question,
    language,
    store: await findStore(db, store),
    recordedOn,
  }
  return Array.fromAsync(answerQuestion({ provider, db }, input))
}

async function findStore(db: Kysely<Database>, id: string): Promise<Store> {
  const store = (await listStores(db)).find((item) => item.id === id)
  if (!store) throw new Error(`The store ${id} is not in the database. Run pnpm db:seed.`)
  return store
}
