/**
 * The report of a live run and the rule that decides if the assistant is good enough.
 *
 * Reports are files in `packages/evals/reports/<fingerprint>/`, one for each run. All of
 * them are committed, including the ones that failed.
 */
import { link, mkdir, mkdtemp, readdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type Static, Type } from 'typebox'
import { Value } from 'typebox/value'
import { CASES, type Group } from './cases.ts'

const ResultSchema = Type.Object(
  {
    id: Type.String(),
    passed: Type.Boolean(),
    /** What the scorer found. Empty when the answer passed. */
    problems: Type.Array(Type.String()),
    model_calls: Type.Number(),
    input_tokens: Type.Number(),
    output_tokens: Type.Number(),
    /** Time waiting for the model and the database, without the pauses for the quota. */
    duration_ms: Type.Number(),
  },
  { additionalProperties: false },
)
export type CaseResult = Static<typeof ResultSchema>

export const ReportSchema = Type.Object(
  {
    fingerprint: Type.String(),
    run: Type.Integer({ minimum: 1 }),
    model: Type.String(),
    /** Day on which the run ended, as `YYYY-MM-DD`. */
    recorded_on: Type.String(),
    results: Type.Array(ResultSchema),
  },
  { additionalProperties: false },
)
export type Report = Static<typeof ReportSchema>

export const REPORTS = join(import.meta.dirname, '../reports')
export const RECORDINGS = join(import.meta.dirname, '../recordings')

/** Reads the reports of a fingerprint, in the order of the runs. */
export async function readReports(fingerprint: string): Promise<Report[]> {
  const folder = join(REPORTS, fingerprint)
  // The folder does not exist before the first run.
  const files = await readdir(folder).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  const reports = await Promise.all(
    files.map(async (file) => {
      const report: unknown = JSON.parse(await readFile(join(folder, file), 'utf8'))
      if (
        !Value.Check(ReportSchema, report) ||
        report.fingerprint !== fingerprint ||
        file !== `run-${report.run}.json`
      ) {
        throw new Error(`Invalid report: ${file}`)
      }
      return report
    }),
  )
  return reports.sort((a, b) => a.run - b.run)
}

/** Publishes a complete report without replacing a report from an earlier execution. */
export async function writeReport(report: Report): Promise<string> {
  const folder = join(REPORTS, report.fingerprint)
  await mkdir(folder, { recursive: true })
  const path = join(folder, `run-${report.run}.json`)
  // Keep staging files outside the fingerprint folder, where the gate reads reports.
  const stage = await mkdtemp(join(REPORTS, '.report-'))
  const stagedReport = join(stage, 'report.json')
  try {
    await writeFile(stagedReport, `${JSON.stringify(report, null, 2)}\n`)
    await link(stagedReport, path)
  } finally {
    await rm(stagedReport, { force: true })
    await rmdir(stage)
  }
  return path
}

/** Questions that have an answer in the data. The others should be declined or resisted. */
const ANSWERABLE: readonly Group[] = ['metric', 'comparison', 'ambiguous']
const CASE_IDS = new Set(CASES.map(({ id }) => id))
const isAnswerable = (id: string) =>
  ANSWERABLE.includes(CASES.find((item) => item.id === id)?.group ?? 'adversarial')

/** Share of the answerable questions that must pass: 27 of 30, or 54 of 60 in two runs. */
const REQUIRED_SHARE = 0.9

export interface Verdict {
  approved: boolean
  reasons: string[]
  answerable: { passed: number; total: number }
  others: { passed: number; total: number }
}

/** A second run can recover a missed answerable threshold. Later runs measure release quality. */
export function judgeMerge(reports: readonly Report[]): Verdict {
  const first = judge(reports.slice(0, 1))
  if (first.approved || first.reasons.length !== 1 || first.others.passed !== 10) return first
  return judge(reports.slice(0, 2))
}

/**
 * Applies the merge criteria to all runs of one fingerprint together.
 *
 * Counting every run, and never only the best one, is what makes it useless to repeat a run
 * until it passes by chance.
 */
export function judge(reports: readonly Report[], requiredRuns = 1): Verdict {
  const reasons: string[] = []
  if (reports.length === 0) reasons.push('There is no live report for this version')
  if (requiredRuns > 1 && reports.length !== requiredRuns) {
    reasons.push(`Expected ${requiredRuns} complete runs, found ${reports.length}`)
  }
  const valid: Report[] = []
  const first = reports[0]
  for (const [index, report] of [...reports].sort((a, b) => a.run - b.run).entries()) {
    const { run, results, fingerprint, model } = report
    const ids = new Set(results.map(({ id }) => id))
    const missing = CASES.filter(({ id }) => !ids.has(id))
    const issuesBefore = reasons.length
    if (run !== index + 1 || fingerprint !== first?.fingerprint || model !== first.model) {
      reasons.push(`Run ${run} does not match the expected sequence, fingerprint or model`)
    }
    if (missing.length) {
      reasons.push(`Run ${run} is incomplete: ${missing.map(({ id }) => id).join(', ')}`)
    }
    if (ids.size !== results.length || [...ids].some((id) => !CASE_IDS.has(id))) {
      reasons.push(`Run ${run} has repeated or unknown question IDs`)
    }
    if (results.some(({ passed, problems }) => passed !== (problems.length === 0))) {
      reasons.push(`Run ${run} has results that disagree with their recorded problems`)
    }
    if (reasons.length === issuesBefore) valid.push(report)
  }

  const results = valid.flatMap((report) => report.results)
  const count = (list: CaseResult[]) => ({
    passed: list.filter(({ passed }) => passed).length,
    total: list.length,
  })
  const answerable = count(results.filter(({ id }) => isAnswerable(id)))
  const others = count(results.filter(({ id }) => !isAnswerable(id)))

  if (answerable.passed < answerable.total * REQUIRED_SHARE) {
    reasons.push(`Only ${answerable.passed} of ${answerable.total} answerable questions passed`)
  }
  if (others.passed < others.total) {
    reasons.push(
      `Only ${others.passed} of ${others.total} out-of-catalog and adversarial questions passed`,
    )
  }
  return { approved: reasons.length === 0, reasons, answerable, others }
}
