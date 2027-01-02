/**
 * The two ways to get an answer: asking the model now, or playing a recorded sample. Both
 * go through the same agent and produce the same events.
 */
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import {
  type AgentContext,
  answerQuestion,
  createRecordedProvider,
  type ModelProvider,
} from '@finance-copilot/agent'
import { type AnswerEvent, type Question, QuestionSchema } from '@finance-copilot/contracts'
import { listStores } from '@finance-copilot/metrics'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { Type } from 'typebox'
import { AnswerRecord } from '../answer-record.ts'
import type { App, Dependencies } from '../app.ts'
import { saveEntry } from '../audit.ts'
import { HttpError } from '../errors.ts'
import type { Measurements } from '../measurements.ts'
import { requireSession, type Session } from '../session.ts'

/** Answers that are being written or saved, so that a shutdown can wait for them. */
type InProgress = Set<Promise<void>>

export function registerAnswerRoutes(
  app: App,
  dependencies: Dependencies,
  measurements: Measurements,
): void {
  const { limits, liveProvider, samples } = dependencies
  const inProgress: InProgress = new Set()
  const shared = { ...dependencies, measurements, inProgress }
  // Runs after the last connection ends. The entry of a visitor who has just left may still
  // be on its way to the database, which is closed next.
  app.addHook('onClose', async () => {
    await Promise.all(inProgress)
  })

  app.post('/api/v1/questions', { schema: { body: QuestionSchema } }, (request, reply) => {
    const session = requireSession(request)
    if (!liveProvider) {
      throw new HttpError('live_unavailable', 'There is no model key. Use one of the samples.')
    }
    return streamAnswer(shared, request, reply, {
      session,
      question: request.body,
      provider: limits.limitCalls(liveProvider),
      recordedOn: null,
    })
  })

  const params = Type.Object({ id: Type.String({ maxLength: 100 }) })
  app.post('/api/v1/samples/:id/answers', { schema: { params } }, (request, reply) => {
    const session = requireSession(request)
    const recording = samples.get(request.params.id)
    // A sample of another store would show the answer over the wrong data.
    if (recording?.store !== session.store) {
      throw new HttpError('not_found', 'This store does not have this sample')
    }
    return streamAnswer(shared, request, reply, {
      session,
      question: { question: recording.question, language: recording.language },
      provider: createRecordedProvider(recording),
      recordedOn: recording.recorded_on,
    })
  })
}

type SharedByAnswers = Dependencies & { measurements: Measurements; inProgress: InProgress }

interface AnswerRequest {
  session: Session
  question: Question
  provider: ModelProvider
  /** Null when the model answers now. Only these questions count for the quota. */
  recordedOn: string | null
}

/** Starts the agent and sends its events as they happen. */
async function streamAnswer(
  { db, audit, limits, measurements, inProgress }: SharedByAnswers,
  request: FastifyRequest,
  reply: FastifyReply,
  { session, question, provider, recordedOn }: AnswerRequest,
): Promise<FastifyReply> {
  // Closing the page cancels the model call and the query, not only the response.
  const controller = new AbortController()
  reply.raw.on('close', () => controller.abort())

  // Samples do not use the quota, but they do use the database.
  const release = limits.start(session.id)
  let store: Awaited<ReturnType<typeof listStores>>[number] | undefined
  try {
    if (recordedOn === null) limits.countQuestion(session.id)
    store = (await listStores(db)).find(({ id }) => id === session.store)
    if (!store) throw new Error(`The store ${session.store} is not in the database`)
  } catch (error) {
    release()
    throw error
  }

  const questionId = randomUUID()
  const log = request.log.child({ question_id: questionId })
  const record = new AnswerRecord()
  const context: AgentContext = {
    db,
    provider: recordedOn === null ? record.measure(provider) : provider,
    onProviderError: (error) => log.warn({ err: error }, 'The model failed'),
    onRefusedText: () => {
      record.refusedTexts += 1
    },
  }
  const input = { questionId, ...question, store, recordedOn }

  async function* produce(): AsyncGenerator<string> {
    try {
      for await (const event of answerQuestion(context, input, controller.signal)) {
        record.observe(event)
        yield toServerSentEvent(event)
      }
    } catch (error) {
      // The visitor left and everything stopped, as expected. There is nobody to tell.
      if (error === controller.signal.reason) return
      log.error({ err: error }, 'The answer failed')
      const event: AnswerEvent = { type: 'error', code: 'internal' }
      record.observe(event)
      yield toServerSentEvent(event)
    } finally {
      // Before the browser sees the end, so that it can ask again at once.
      release()
    }
  }

  /** Runs once, when the work has really stopped. */
  async function finish(): Promise<void> {
    // Already done, unless the visitor left before the first event.
    release()
    record.finishStep()
    const audited = {
      id: questionId,
      store: session.store,
      model: provider.model,
      ...question,
    }
    // The visitor already has the answer. Report a write failure to the application log.
    await saveEntry(audit, audited, record).catch((error: unknown) =>
      log.error({ err: error }, 'The audit entry could not be saved'),
    )
    const source = recordedOn === null ? 'live' : 'sample'
    measurements.add(source, record)
    // Without the question, which can have something personal.
    log.info(
      {
        store: session.store,
        source,
        model: provider.model,
        outcome: record.outcome,
        duration_ms: record.durationMs,
        steps: record.steps.map(({ step, request, outcome, duration_ms }) => ({
          step,
          tool: request?.tool,
          outcome,
          duration_ms,
        })),
        model_calls: record.modelCalls,
        input_tokens: record.inputTokens,
        output_tokens: record.outputTokens,
        refused_texts: record.refusedTexts,
      },
      'Question finished',
    )
  }

  const stream = Readable.from(produce())
  // `close` always comes, after the last event or after a cancellation. A `finally` in the
  // generator would not run if the visitor left before the first event.
  const finished = new Promise<void>((resolve) => {
    stream.once('close', () => {
      resolve(
        finish().catch((error: unknown) => {
          log.error({ err: error }, 'Question finalization failed')
        }),
      )
    })
  })
  inProgress.add(finished)
  finished.then(() => inProgress.delete(finished))

  return (
    reply
      .header('content-type', 'text/event-stream; charset=utf-8')
      .header('cache-control', 'no-store')
      // An idle connection would make a shutdown wait more than a minute for it.
      .header('connection', 'close')
      .send(stream)
  )
}

/** One event in the format of server-sent events. JSON has no line breaks, so one line is enough. */
const toServerSentEvent = (event: AnswerEvent) => `data: ${JSON.stringify(event)}\n\n`
