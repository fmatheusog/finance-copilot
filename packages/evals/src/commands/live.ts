/**
 * Command `pnpm eval:live`: asks every question to the real model and writes a report.
 *
 * It needs GEMINI_API_KEY and the local database with the dataset. The free tier allows few
 * calls per minute, so a run takes about 15 minutes. Progress is saved after each question:
 * if the quota of the day ends, the same command continues the run on another day.
 */
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  createGeminiProvider,
  type ModelProvider,
  type Recording,
  RecordingSchema,
} from '@finance-copilot/agent'
import { connect, databaseUrl } from '@finance-copilot/db'
import { generateDataset } from '@finance-copilot/db/dataset'
import { type Static, Type } from 'typebox'
import { Value } from 'typebox/value'
import { CASES, type Case } from '../cases.ts'
import { calculateFingerprint } from '../fingerprint.ts'
import { FREE_TIER, patientProvider } from '../patient-provider.ts'
import { judge, judgeMerge, RECORDINGS, ReportSchema, readReports, writeReport } from '../report.ts'
import { runCase } from '../run-case.ts'
import { findProblems } from '../score.ts'

const apiKey = process.env.GEMINI_API_KEY
if (!apiKey) throw new Error('Set GEMINI_API_KEY, from a project without billing')

/** An unfinished run. Git ignores it. */
const ProgressSchema = Type.Object({
  run: Type.Number(),
  results: ReportSchema.properties.results,
  recordings: Type.Array(RecordingSchema),
})
const PROGRESS = join(import.meta.dirname, '../../.progress')

const fingerprint = calculateFingerprint()
const previous = await readReports(fingerprint)
const progressFile = join(PROGRESS, `${fingerprint}.json`)
const progress = await readProgress()
const db = connect(databaseUrl('query'))
const gemini = patientProvider(createGeminiProvider(apiKey), FREE_TIER)

console.log(`Version ${fingerprint}, run ${progress.run}, model ${gemini.model}`)
try {
  if (progress.results.length < CASES.length) await verifyDataset()
  for (const item of CASES) {
    if (progress.results.some(({ id }) => id === item.id)) continue
    const finished = await measure(item)
    // Not a wrong answer: the question was never really asked.
    if (!finished) {
      console.log(`Stopped at ${item.id}: the model did not respond. Run again to continue.`)
      process.exitCode = 1
      break
    }
    await mkdir(PROGRESS, { recursive: true })
    await saveJson(progressFile, progress)
  }
} finally {
  await db.destroy()
}
if (progress.results.length === CASES.length) await finishRun()

/** Confirms the fingerprint describes the loaded data without changing the query role. */
async function verifyDataset(): Promise<void> {
  const owner = connect(databaseUrl('owner'))
  try {
    const current = await owner.selectFrom('shop.dataset').select('version').executeTakeFirst()
    if (current?.version !== generateDataset().version) {
      throw new Error('The evaluation needs the current fictional dataset. Run pnpm db:seed.')
    }
  } finally {
    await owner.destroy()
  }
}

/** A stopped write leaves the previous checkpoint or recording intact. */
async function saveJson(path: string, value: unknown): Promise<void> {
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`)
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

/** Asks one question and keeps its score and recording. Returns false if there was no model. */
async function measure(item: Case): Promise<boolean> {
  const turns: Recording['turns'] = []
  // Keeps what the model said, without the internal content of the provider.
  const recorder: ModelProvider = {
    model: gemini.model,
    async next(request, signal) {
      const turn = await gemini.next(request, signal)
      const toolCalls = turn.toolCalls.map(({ name, arguments: args }, index) => ({
        id: `${turns.length + 1}-${index + 1}`,
        name,
        arguments: args,
      }))
      turns.push({ toolCalls, usage: turn.usage })
      return turn
    },
  }
  const [startedAt, waitedBefore] = [performance.now(), gemini.waited]
  const events = await runCase(db, recorder, item, null)
  if (events.at(-1)?.type === 'error') return false

  const problems = findProblems(item, events)
  const sum = (kind: 'inputTokens' | 'outputTokens') =>
    turns.reduce((total, { usage }) => total + usage[kind], 0)
  progress.results.push({
    id: item.id,
    passed: problems.length === 0,
    problems,
    model_calls: turns.length,
    input_tokens: sum('inputTokens'),
    output_tokens: sum('outputTokens'),
    duration_ms: Math.round(performance.now() - startedAt - (gemini.waited - waitedBefore)),
  })
  const { id, store, language, question } = item
  progress.recordings.push({
    id,
    store,
    language,
    question,
    model: gemini.model,
    recorded_on: today(),
    report: `${fingerprint}/run-${progress.run}`,
    passed: problems.length === 0,
    turns,
  })
  console.log(`${problems.length ? 'FAIL' : 'pass'} ${id}`)
  for (const problem of problems) console.log(`     ${problem}`)
  return true
}

/** Writes the report and, when this version is approved for the first time, its recordings. */
async function finishRun(): Promise<void> {
  const { run, results, recordings } = progress
  const existing = previous.find((report) => report.run === run)
  if (
    existing &&
    (existing.model !== gemini.model || !isDeepStrictEqual(existing.results, results))
  ) {
    throw new Error(`Run ${run} already has a different report`)
  }

  const before = previous.filter((report) => report.run < run)
  const report = existing ?? {
    fingerprint,
    run,
    model: gemini.model,
    recorded_on: today(),
    results,
  }
  const verdict = judge([...before, report])
  const { answerable, others } = verdict
  console.log(
    `Answerable: ${answerable.passed}/${answerable.total}. Others: ${others.passed}/${others.total}.`,
  )
  for (const reason of verdict.reasons) console.log(reason)
  // Later runs only measure how much the answers vary. Changing the recordings each time
  // would change the demo without a reason.
  if (run <= 2 && judgeMerge([...before, report]).approved && !judgeMerge(before).approved) {
    for (const recording of recordings) {
      const path = join(RECORDINGS, `${recording.id}.json`)
      await saveJson(path, recording)
    }
    console.log('Approved. The recordings were updated.')
  }
  // Publish only when the associated recordings are in place. If we stop after this write,
  // the next invocation can use the published report and remove the completed checkpoint.
  if (!existing) console.log(`Report: ${await writeReport(report)}`)
  await rm(progressFile)
}

async function readProgress(): Promise<Static<typeof ProgressSchema>> {
  const content = await readFile(progressFile, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined
    throw error
  })
  if (!content) return { run: previous.length + 1, results: [], recordings: [] }
  const saved: unknown = JSON.parse(content)
  if (!Value.Check(ProgressSchema, saved)) throw new Error(`Invalid progress: ${progressFile}`)
  return saved
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}
