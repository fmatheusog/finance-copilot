/**
 * Identifies everything that affects the answers (ADR 0006).
 *
 * A live report only counts for the version of the system that it measured. When any of
 * these parts changes, the fingerprint changes and CI asks for a new live run.
 */
import { createHash } from 'node:crypto'
import {
  buildPrompt,
  describeForModel,
  GEMINI_MODEL,
  GEMINI_SETTINGS,
  LIMITS,
  resultReferences,
  TOOLS,
} from '@finance-copilot/agent'
import {
  type ComparisonResult,
  LANGUAGES,
  METRICS,
  type Measure,
  type MetricResult,
} from '@finance-copilot/contracts'
import { generateDataset } from '@finance-copilot/db/dataset'
import { CASES } from './cases.ts'

/** Returns 12 characters, enough to never repeat in this project and short enough to read. */
export function calculateFingerprint(): string {
  const dataset = generateDataset()
  const parts = {
    model: GEMINI_MODEL,
    settings: GEMINI_SETTINGS,
    limits: LIMITS,
    tools: TOOLS,
    metrics: METRICS,
    prompts: dataset.stores.map(({ id, name, description }) =>
      buildPrompt({ id, name, description }),
    ),
    results: exampleResults(),
    dataset: dataset.version,
    cases: CASES,
  }
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 12)
}

/**
 * What the model would read about two invented results, in both languages. It stands for the
 * format of every result, so that a change in a label or in the rounding is also noticed.
 */
function exampleResults(): object[] {
  const period = { from: '2026-02-10', to: '2026-03-31' }
  const measure = (value: number): Measure => ({ value, volume: 1_234 })
  const change = {
    first: measure(200_050),
    second: measure(100_000),
    difference: -100_050,
    relative_change: -0.5001,
  }
  const metric: MetricResult = {
    kind: 'metric',
    request: { metric: 'average_order_value', period, group_by: 'month' },
    total: measure(150_000),
    segments: [
      { key: '2026-02-01', measure: measure(200_050) },
      { key: '2026-03-01', measure: measure(100_000) },
    ],
    queries: [],
  }
  const comparison: ComparisonResult = {
    kind: 'comparison',
    request: {
      metric: 'average_order_value',
      first_period: { from: '2026-02-01', to: '2026-02-28' },
      second_period: { from: '2026-03-01', to: '2026-03-31' },
      group_by: 'payment_method',
    },
    same_length: false,
    total: change,
    segments: [{ key: 'pix', change }],
    queries: [],
  }
  return LANGUAGES.flatMap((language) =>
    [metric, comparison].map((result) =>
      describeForModel(result, resultReferences('r1', result, language), language),
    ),
  )
}
