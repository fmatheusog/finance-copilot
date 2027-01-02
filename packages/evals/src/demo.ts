import { join } from 'node:path'
import { createRecordedProvider, type Recording } from '@finance-copilot/agent'
import type { DemoAnswer, DemoIndex } from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import { listStores } from '@finance-copilot/metrics'
import type { Kysely } from 'kysely'
import { CASES } from './cases.ts'
import { runCase } from './run-case.ts'

/** Folder of the exported files, which are committed. */
export const DEMO = join(import.meta.dirname, '../demo')

/**
 * Creates the files of the public demo, by name.
 *
 * The recorded turns go through the real agent, catalog and database, and the result is what
 * the API would have sent. Only answers that passed the evaluation are included: the demo
 * shows what the assistant does, and its failures are in the published reports.
 */
export async function buildDemo(
  db: Kysely<Database>,
  recordings: readonly Recording[],
): Promise<Map<string, string>> {
  // In the order of the question set, which goes from the simplest to the hardest.
  const shown = CASES.flatMap((item) => {
    const recording = recordings.find(({ id }) => id === item.id)
    return recording?.passed ? [{ item, recording }] : []
  })

  const index: DemoIndex = {
    stores: await listStores(db),
    live_model: null,
    samples: shown.map(({ item: { id, store, language, question } }) => ({
      id,
      store,
      language,
      question,
    })),
  }
  const files = new Map([['index.json', toFile(index)]])
  for (const { item, recording } of shown) {
    const provider = createRecordedProvider(recording)
    const answer: DemoAnswer = {
      events: await runCase(db, provider, item, recording.recorded_on),
    }
    files.set(`answers/${item.id}.json`, toFile(answer))
  }
  return files
}

const toFile = (content: object) => `${JSON.stringify(content, null, 1)}\n`
