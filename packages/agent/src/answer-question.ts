/**
 * The agent loop: asks the model what to do, does it, and repeats until there is an answer.
 *
 * It is written here, and not taken from a framework, because this is where the limits,
 * the validation, the cancellation and the error handling live (ADR 0005).
 */
import {
  type AnswerEvent,
  ComparisonRequestSchema,
  type ComparisonResult,
  DIMENSIONS,
  type Filters,
  formatSegment,
  type Language,
  MetricRequestSchema,
  type MetricResult,
  type StepRequest,
  type Store,
} from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import {
  comparePeriods,
  InvalidRequestError,
  QueryTimeoutError,
  queryMetric,
} from '@finance-copilot/metrics'
import type { Kysely } from 'kysely'
import { buildPrompt } from './prompt.ts'
import { type HistoryItem, type ModelProvider, ProviderError, type ToolCall } from './provider.ts'
import {
  type CheckedText,
  checkText,
  datasetReferences,
  type References,
  resultReferences,
} from './references.ts'
import { checkSegments, queriedSegments } from './segments.ts'
import { type FinishArguments, FinishSchema, parseArguments, TOOLS } from './tools.ts'

/** Limits of one question. They protect the quota of the model and the database. */
export const LIMITS = {
  /** Times the model is called. Includes corrections and refused requests. */
  modelTurns: 8,
  /** Queries requested, also counting the ones that were refused. */
  steps: 8,
  /** Chances to correct a text with loose digits or unknown references. */
  textCorrections: 1,
} as const

export interface AgentContext {
  provider: ModelProvider
  /** Connection with the query role. */
  db: Kysely<Database>
  /**
   * Receives the technical reason when the model fails. The visitor only sees a general
   * message, so without this nobody could tell a wrong key from an outage.
   */
  onProviderError?: (error: ProviderError) => void
  /** Called for each text with a number that no query returned. The visitor never sees it. */
  onRefusedText?: () => void
}

export interface AgentInput {
  questionId: string
  question: string
  language: Language
  /** Comes from the session. The model never receives a way to change it. */
  store: Store
  /** Date of the recording being played, or null when the model is live. */
  recordedOn: string | null
}

/**
 * Answers a question, producing each event as it happens.
 *
 * Problems that the visitor should see are events. Anything unexpected, including a
 * cancellation, is thrown, and the caller decides what to do.
 */
export async function* answerQuestion(
  context: AgentContext,
  input: AgentInput,
  signal?: AbortSignal,
): AsyncGenerator<AnswerEvent> {
  const { provider } = context
  yield {
    type: 'started',
    question_id: input.questionId,
    store: input.store.id,
    question: input.question,
    language: input.language,
    model: provider.model,
    recorded_on: input.recordedOn,
  }

  const known: Known = {
    references: datasetReferences(input.language),
    segments: new Set(),
    hasData: false,
  }
  const history: HistoryItem[] = [
    { role: 'user', text: `Language of the answer: ${input.language}\n\n${input.question}` },
  ]
  const request = { system: buildPrompt(input.store), tools: TOOLS, history }
  let steps = 0
  let corrections = 0
  // Why there is no answer, if the loop ends without one.
  let missing: 'step_limit' | 'invalid_response' = 'step_limit'

  for (let turn = 0; turn < LIMITS.modelTurns; turn++) {
    let response: Awaited<ReturnType<ModelProvider['next']>>
    try {
      response = await provider.next(request, signal)
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error
      context.onProviderError?.(error)
      yield { type: 'error', code: error.code }
      return
    }
    history.push({ role: 'model', turn: response })
    missing = 'step_limit'

    // Providers are asked to always call a tool, but the answer of a model is never certain.
    if (response.toolCalls.length === 0) {
      missing = 'invalid_response'
      history.push({ role: 'user', text: 'Use one of the tools. To end, call finish.' })
      continue
    }

    const results: { id: string; name: string; result: object }[] = []
    for (const call of response.toolCalls) {
      const reply = (result: object) => results.push({ id: call.id, name: call.name, result })

      if (call.name === 'finish') {
        if (response.toolCalls.length > 1) {
          // It was written before the model saw the results of the other calls.
          reply({ error: 'Call finish alone, after reading the results.' })
          continue
        }
        const finish = parseFinish(call, known, input)
        if (finish.ok) {
          yield finish.event
          yield { type: 'done' }
          return
        }
        if (finish.wrongNumbers) context.onRefusedText?.()
        if (finish.wrongNumbers && corrections++ >= LIMITS.textCorrections) {
          yield { type: 'no_answer', reason: 'number_check_failed' }
          yield { type: 'done' }
          return
        }
        missing = 'invalid_response'
        reply({ error: finish.message })
        continue
      }

      if (++steps > LIMITS.steps) {
        reply({ error: 'The limit of queries was reached. Call finish with the data you have.' })
        continue
      }
      const step = `r${steps}`
      const parsed = parseStep(call)
      if (!parsed.ok) {
        yield { type: 'step_failed', step, reason: 'refused', message: parsed.message }
        reply({ error: parsed.message })
        continue
      }

      yield { type: 'step_started', step, request: parsed.value }
      try {
        const result = await runStep(context, input.store, parsed.value, signal)
        yield { type: 'step_finished', step, result }
        known.hasData = true
        for (const key of queriedSegments(result)) known.segments.add(key)
        const added = resultReferences(step, result, input.language)
        for (const [name, text] of added) known.references.set(name, text)
        reply(describeForModel(result, added, input.language))
      } catch (error) {
        const failure = expectedFailure(error)
        if (!failure) throw error
        yield { type: 'step_failed', step, ...failure }
        reply({ error: failure.message })
      }
    }
    history.push({ role: 'tools', results })
  }

  // The visitor still sees the data of the steps that worked.
  yield { type: 'no_answer', reason: missing }
  yield { type: 'done' }
}

/** Validates a call that asks for data. */
function parseStep(call: ToolCall) {
  if (call.name === 'query_metric') {
    const parsed = parseArguments(MetricRequestSchema, call.arguments)
    return parsed.ok
      ? {
          ok: true as const,
          value: { tool: call.name, arguments: parsed.value } satisfies StepRequest,
        }
      : parsed
  }
  if (call.name === 'compare_periods') {
    const parsed = parseArguments(ComparisonRequestSchema, call.arguments)
    return parsed.ok
      ? {
          ok: true as const,
          value: { tool: call.name, arguments: parsed.value } satisfies StepRequest,
        }
      : parsed
  }
  // The name is not repeated: this text is shown, and the model could hide a number in it.
  return { ok: false as const, message: 'There is no tool with that name.' }
}

function runStep(
  { db }: AgentContext,
  store: Store,
  request: StepRequest,
  signal: AbortSignal | undefined,
): Promise<MetricResult | ComparisonResult> {
  return request.tool === 'query_metric'
    ? queryMetric(db, store.id, request.arguments, { signal })
    : comparePeriods(db, store.id, request.arguments, { signal })
}

/** Recognizes the failures that the model can correct. Any other one is a bug or an outage. */
function expectedFailure(
  error: unknown,
): { reason: 'refused' | 'timeout'; message: string } | undefined {
  if (error instanceof InvalidRequestError) return { reason: 'refused', message: error.message }
  if (error instanceof QueryTimeoutError) {
    return { reason: 'timeout', message: 'The query took too long. Use a shorter period.' }
  }
  return undefined
}

/**
 * Describes a result for the model: the text of each reference, and what it could only know
 * by comparing numbers itself.
 */
export function describeForModel(
  result: MetricResult | ComparisonResult,
  added: References,
  language: Language,
): object {
  const { group_by, filters } = result.request
  const shared = {
    total_covers: describeTotal(filters),
    references: Object.fromEntries(added),
    // Without these, the identifiers ended up in the text. Dates have their own references.
    ...(DIMENSIONS.some((dimension) => dimension === group_by) && {
      names: Object.fromEntries(
        result.segments.map(({ key }) => [key, formatSegment(key, language)]),
      ),
    }),
  }
  if (result.kind === 'comparison') {
    return {
      ...shared,
      // Already in this order for sums. For rates it means nothing, so it is not said.
      segments_order: 'Sums are ordered from the largest change to the smallest.',
      ...(!result.same_length && {
        warning: 'The periods have different lengths. Say so in the answer.',
      }),
    }
  }
  return { ...shared, ...extremes(result.segments), ...(shared.names && ranking(result.segments)) }
}

/**
 * Says what the total is about. The first live evaluation had an answer that gave the total
 * of the store as if it were the credit card, which nothing in the result contradicted.
 */
function describeTotal(filters: Filters = {}): string {
  const values = Object.values(filters)
  return values.length ? `only ${values.join(' and ')}` : 'the whole store, not one segment'
}

/**
 * Puts the segments of a dimension in order, for answers that list all of them. The second live
 * evaluation had a list "from the best" that was not in order. With a tie there is none, for the
 * same reason as in `extremes`.
 */
function ranking(segments: MetricResult['segments']): { from_highest_to_lowest?: string[] } {
  const values = segments.map(({ measure }) => measure.value)
  if (values.includes(null) || new Set(values).size < values.length) return {}
  const sorted = segments.toSorted((a, b) => (b.measure.value ?? 0) - (a.measure.value ?? 0))
  return { from_highest_to_lowest: sorted.map(({ key }) => key) }
}

/**
 * Finds the segments with the highest and the lowest value. In a tie there is none: naming
 * one of them would make the model say that it was ahead of the others.
 */
function extremes(segments: MetricResult['segments']): { highest?: string; lowest?: string } {
  const values = segments.flatMap(({ measure }) => measure.value ?? [])
  const only = (value: number) => {
    const found = segments.filter(({ measure }) => measure.value === value)
    return found.length === 1 ? found[0]?.key : undefined
  }
  if (values.length < 2) return {}
  const highest = only(Math.max(...values))
  const lowest = only(Math.min(...values))
  return { ...(highest && { highest }), ...(lowest && { lowest }) }
}

type Finish =
  | { ok: true; event: Extract<AnswerEvent, { type: 'answer' }> }
  | { ok: false; message: string; wrongNumbers: boolean }

/** What the queries of a question returned until now, which is all that an answer can use. */
interface Known {
  references: References
  segments: Set<string>
  hasData: boolean
}

/**
 * Checks the final text. It is only shown if every number in it comes from a query, and if the
 * segments that it names were queried.
 */
function parseFinish(call: ToolCall, known: Known, { store, language }: AgentInput): Finish {
  const parsed = parseArguments(FinishSchema, call.arguments)
  if (!parsed.ok) return { ok: false, message: parsed.message, wrongNumbers: false }

  const { outcome, suggested_metrics } = parsed.value
  // Without data, there is nothing to support an answer, whatever the text says.
  if (outcome !== 'declined' && !known.hasData) {
    return {
      ok: false,
      message: 'No query returned data. Query first, or use the outcome declined.',
      wrongNumbers: false,
    }
  }
  const written = splitTexts(parsed.value)
  const texts = written.map((text) => checkText(text, known.references))
  // The model corrects the answer and forgets the interpretation if nobody says where it is.
  const problems = texts.flatMap((text, index) =>
    text.ok ? [] : text.problems.map((it) => `${index ? 'answer' : 'interpretation'}: ${it}`),
  )
  // The other outcomes name segments to say that they were not queried.
  if (outcome === 'answered') {
    problems.push(...checkSegments(written.join('\n'), known.segments, store, language))
  }
  if (problems.length) {
    return {
      ok: false,
      message: `The text was refused. ${problems.slice(0, 8).join(' ')} Call finish again.`,
      wrongNumbers: true,
    }
  }
  const [interpretation = [], ...paragraphs] = texts.map(inlinesOf)
  return {
    ok: true,
    event: { type: 'answer', outcome, interpretation, paragraphs, suggested_metrics },
  }
}

/** The interpretation first, followed by each paragraph of the answer. */
function splitTexts({ interpretation, answer }: FinishArguments): string[] {
  const paragraphs = answer
    .split(/\n\s*\n/)
    .map((text) => text.trim())
    .filter(Boolean)
  return [interpretation.trim(), ...paragraphs]
}

const inlinesOf = (text: CheckedText) => (text.ok ? text.inlines : [])
