/**
 * Command `pnpm benchmark`: measures the latency of every catalog query on the full dataset
 * (requirement Q4).
 *
 * Each query covers the two years, the longest period that exists, so the results are the
 * worst case and not a typical question. Queries run one at a time: the goal is the time a
 * visitor waits for a step, not how many visitors the database supports.
 */
import { execFileSync } from 'node:child_process'
import { cpus } from 'node:os'
import { DATASET_START, METRIC_IDS, type MetricRequest, TODAY } from '@finance-copilot/contracts'
import { connect, databaseUrl } from '@finance-copilot/db'
import { queryMetric } from '../query-metric.ts'

const WARM_UP = 20
const RUNS = 200
const TARGET_MS = 300

const db = connect(databaseUrl('query'), { maxConnections: 1 })

/** Runs a request many times and returns the times in milliseconds, from low to high. */
async function measureRequest(request: MetricRequest): Promise<number[]> {
  const times: number[] = []
  for (let run = 0; run < WARM_UP + RUNS; run++) {
    const start = performance.now()
    await queryMetric(db, 'aurora', request)
    // The first runs also fill caches and plan the query, so they do not count.
    if (run >= WARM_UP) times.push(performance.now() - start)
  }
  return times.sort((a, b) => a - b)
}

const percentile = (sorted: number[], p: number) =>
  sorted[Math.ceil((p / 100) * sorted.length) - 1] ?? Number.NaN

try {
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
  console.log(`Hardware: ${cpus()[0]?.model.trim()}, ${cpus().length} threads`)
  console.log(`Commit: ${commit}. ${RUNS} runs per query, after ${WARM_UP} to warm up.\n`)
  console.log('| Metric | Grouped by | p50 (ms) | p95 (ms) |\n|---|---|---|---|')

  // An empty database would be very fast and look like a good result.
  const period = { from: DATASET_START, to: TODAY }
  const { total } = await queryMetric(db, 'aurora', { metric: 'gross_revenue', period })
  if (!total.value) throw new Error('The dataset is not loaded. Run pnpm db:seed first.')

  let worst = 0
  for (const metric of METRIC_IDS) {
    // The three dimensions run the same query with another column, so one represents them.
    for (const group_by of [undefined, 'product_category', 'week', 'month'] as const) {
      const times = await measureRequest({
        metric,
        period,
        ...(group_by && { group_by }),
      })
      const p95 = percentile(times, 95)
      worst = Math.max(worst, p95)
      const cells = [metric, group_by ?? '-', percentile(times, 50).toFixed(1), p95.toFixed(1)]
      console.log(`| ${cells.join(' | ')} |`)
    }
  }
  console.log(`\nWorst p95: ${worst.toFixed(1)} ms. Target: ${TARGET_MS} ms.`)
  if (worst > TARGET_MS) process.exitCode = 1
} finally {
  await db.destroy()
}
