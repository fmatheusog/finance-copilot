/**
 * Numbers about all the questions together, in the format of Prometheus.
 *
 * The log explains one question. These answer another kind of doubt: whether answers are
 * getting slower, or how often the agent rejects text that its queries do not support.
 */
import { Counter, collectDefaultMetrics, Histogram, Registry } from '@prometheus-io/client'
import type { AnswerRecord } from './answer-record.ts'

// From a query that takes milliseconds to an answer that takes a minute.
const SECONDS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60]

/** Each application has its own registry, so that tests do not add to each other. */
export function createMeasurements() {
  const registry = new Registry()
  const registers = [registry]
  // Memory, processor and delays of the Node.js process.
  collectDefaultMetrics({ register: registry })

  const questions = new Histogram({
    name: 'copilot_question_duration_seconds',
    help: 'Time to answer a question, by outcome. Samples do not call a model.',
    labelNames: ['source', 'outcome'],
    buckets: SECONDS,
    registers,
  })
  const steps = new Histogram({
    name: 'copilot_step_duration_seconds',
    help: 'Time of each query that the assistant asked for',
    labelNames: ['tool', 'outcome'],
    buckets: SECONDS,
    registers,
  })
  const modelCalls = new Histogram({
    name: 'copilot_model_call_duration_seconds',
    help: 'Time of each call to the live model. Errors of the provider are outcomes.',
    labelNames: ['outcome'],
    buckets: SECONDS,
    registers,
  })
  const tokens = new Counter({
    name: 'copilot_model_tokens_total',
    help: 'Tokens used by the live model',
    labelNames: ['direction'],
    registers,
  })
  const refusedTexts = new Counter({
    name: 'copilot_refused_texts_total',
    help: 'Texts refused by validation against the queried evidence',
    registers,
  })

  return {
    registry,
    /** Adds a question that has ended. */
    add(source: 'live' | 'sample', record: AnswerRecord): void {
      questions.observe({ source, outcome: record.outcome }, record.durationMs / 1000)
      for (const { request, outcome, duration_ms } of record.steps) {
        // The name of a tool that does not exist comes from the model, so it is not used.
        steps.observe({ tool: request?.tool ?? 'invalid', outcome }, duration_ms / 1000)
      }
      for (const { outcome, duration_ms } of record.modelCalls) {
        modelCalls.observe({ outcome }, duration_ms / 1000)
      }
      tokens.inc({ direction: 'input' }, record.inputTokens)
      tokens.inc({ direction: 'output' }, record.outputTokens)
      refusedTexts.inc(record.refusedTexts)
    },
  }
}
export type Measurements = ReturnType<typeof createMeasurements>
