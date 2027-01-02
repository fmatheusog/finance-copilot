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
import type { App, Dependencies } from '../app.ts'
import { AnswerRecord, saveEntry } from '../audit.ts'
import { HttpError } from '../errors.ts'
import { requireSession, type Session } from '../session.ts'

export function registerAnswerRoutes(app: App, dependencies: Dependencies): void {
  const { limits, liveProvider, samples } = dependencies

  app.post('/api/v1/questions', { schema: { body: QuestionSchema } }, async (request, reply) => {
    const session = requireSession(request)
    if (!liveProvider) {
      throw new HttpError('live_unavailable', 'There is no model key. Use one of the samples.')
    }
    const release = limits.start(session.id)
    try {
      limits.countQuestion(session.id)
      const provider = limits.limitCalls(liveProvider)
      return await streamAnswer(dependencies, request, reply, release, {
        session,
        question: request.body,
        provider,
        recordedOn: null,
      })
    } catch (error) {
      release()
      throw error
    }
  })

  const params = Type.Object({ id: Type.String({ maxLength: 100 }) })
  app.post('/api/v1/samples/:id/answers', { schema: { params } }, async (request, reply) => {
    const session = requireSession(request)
    const recording = samples.get(request.params.id)
    // A sample of another store would show the answer over the wrong data.
    if (recording?.store !== session.store) {
      throw new HttpError('not_found', 'This store does not have this sample')
    }
    // Samples do not spend quota, but they do use the database.
    const release = limits.start(session.id)
    try {
      return await streamAnswer(dependencies, request, reply, release, {
        session,
        question: { question: recording.question, language: recording.language },
        provider: createRecordedProvider(recording),
        recordedOn: recording.recorded_on,
      })
    } catch (error) {
      release()
      throw error
    }
  })
}

interface AnswerRequest {
  session: Session
  question: Question
  provider: ModelProvider
  recordedOn: string | null
}

/**
 * Starts the agent and sends its events as they happen.
 *
 * After this function returns, `release` belongs to the stream, which calls it when the
 * answer ends for any reason.
 */
async function streamAnswer(
  { db, audit }: Dependencies,
  request: FastifyRequest,
  reply: FastifyReply,
  release: () => void,
  { session, question, provider, recordedOn }: AnswerRequest,
): Promise<FastifyReply> {
  // Closing the page cancels the model call and the query, not only the response. The place
  // is also released here, because a response closed before its first event never runs the
  // generator below.
  const controller = new AbortController()
  reply.raw.on('close', () => {
    controller.abort()
    release()
  })

  const store = (await listStores(db)).find(({ id }) => id === session.store)
  if (!store) throw new Error(`The store ${session.store} is not in the database`)

  const questionId = randomUUID()
  const log = request.log.child({ question_id: questionId })
  const record = new AnswerRecord()
  const context: AgentContext = {
    db,
    provider: record.countTokens(provider),
    onProviderError: (error) => log.warn({ err: error }, 'The model failed'),
  }
  const input = { questionId, ...question, store, recordedOn }

  async function* produce(): AsyncGenerator<string> {
    try {
      for await (const event of answerQuestion(context, input, controller.signal)) {
        record.observe(event)
        yield toServerSentEvent(event)
      }
    } catch (error) {
      // Nobody is reading any more, so there is nothing to tell.
      if (controller.signal.aborted) return
      log.error({ err: error }, 'The answer failed')
      const event: AnswerEvent = { type: 'error', code: 'internal' }
      record.observe(event)
      yield toServerSentEvent(event)
    } finally {
      release()
      const entry = record.toEntry({
        id: questionId,
        store_id: session.store,
        model: provider.model,
        ...question,
      })
      // Without the question, which can have something personal.
      const { store_id, model, outcome, duration_ms, input_tokens, output_tokens } = entry
      log.info(
        { store_id, model, outcome, duration_ms, input_tokens, output_tokens },
        'Question finished',
      )
      // The visitor already has the answer. Losing the entry is a problem for whoever
      // maintains the system, so it goes to the log.
      await saveEntry(audit, entry).catch((error: unknown) =>
        log.error({ err: error }, 'The audit entry could not be saved'),
      )
    }
  }

  return reply
    .header('content-type', 'text/event-stream; charset=utf-8')
    .header('cache-control', 'no-store')
    .send(Readable.from(produce()))
}

/** One event in the format of server-sent events. JSON has no line breaks, so one line is enough. */
const toServerSentEvent = (event: AnswerEvent) => `data: ${JSON.stringify(event)}\n\n`
