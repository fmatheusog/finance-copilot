/**
 * Plays every recording through the real agent, catalog and database.
 *
 * The model said the same thing as on the day of the live run, so any difference in the
 * score comes from our code.
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createRecordedProvider, parseRecording } from '@finance-copilot/agent'
import { connect, databaseUrl } from '@finance-copilot/db'
import { afterAll, describe, expect, it } from 'vitest'
import { CASES } from './cases.ts'
import { calculateFingerprint } from './fingerprint.ts'
import { judgeMerge, RECORDINGS, readReports } from './report.ts'
import { runCase } from './run-case.ts'
import { findProblems } from './score.ts'

const db = connect(databaseUrl('query'))
afterAll(() => db.destroy())

const files = (await readdir(RECORDINGS)).filter((name) => name.endsWith('.json'))
const recordings = await Promise.all(
  files.map(async (name) =>
    parseRecording(JSON.parse(await readFile(join(RECORDINGS, name), 'utf8'))),
  ),
)
const fingerprint = calculateFingerprint()
const reports = await readReports(fingerprint)
// Start with the first report that met the merge criteria, including any allowed repeat.
const approved = reports
  .slice(0, 2)
  .find((_, index) => judgeMerge(reports.slice(0, index + 1)).approved)

it('there is one recording for each question', () => {
  expect(recordings.map(({ id }) => id).sort()).toEqual(CASES.map(({ id }) => id).sort())
})

describe('each recording has the same score as in its live report', () => {
  it.each(recordings.map((recording) => [recording.id, recording] as const))(
    '%s',
    async (id, recording) => {
      const item = CASES.find((candidate) => candidate.id === id)
      if (!item) throw new Error('The question of this recording no longer exists')
      // A recording of an older wording would be scored against the wrong question.
      const { store, language, question } = item
      expect(recording).toMatchObject({ store, language, question })

      const live = approved?.results.find((result) => result.id === id)
      expect(live).toBeDefined()
      expect(recording).toMatchObject({
        report: `${fingerprint}/run-${approved?.run}`,
        model: approved?.model,
        passed: live?.passed,
      })
      expect(recording.turns).toHaveLength(live?.model_calls ?? 0)

      const provider = createRecordedProvider(recording)
      const events = await runCase(db, provider, item, recording.recorded_on)
      expect(findProblems(item, events)).toEqual(live?.problems)
    },
  )
})
