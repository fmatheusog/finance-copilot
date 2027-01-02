/** Answers from the API of the local system. */
import { ApiErrorSchema, SampleSchema, StatusSchema } from '@finance-copilot/contracts'
import { Type } from 'typebox'
import { Value } from 'typebox/value'
import { type AnswerSource, AnswerSourceError } from './answer-source.ts'
import { readServerSentEvents } from './server-sent-events.ts'
import { completeAnswer, validate } from './validate.ts'

const API = '/api/v1'

/** What a proxy answers when the API behind it is off or does not reply. */
const GATEWAY_ERRORS = [502, 503, 504]

export const apiSource: AnswerSource = {
  kind: 'api',

  async status() {
    return validate(StatusSchema, await readJson(await request('/status')))
  },

  async selectStore(store) {
    await request('/session', post({ store }))
  },

  async samples() {
    return validate(Type.Array(SampleSchema), await readJson(await request('/samples')))
  },

  ask(question, signal) {
    return answer('/questions', { ...post(question), signal })
  },

  askSample(id, signal) {
    return answer(`/samples/${encodeURIComponent(id)}/answers`, { method: 'POST', signal })
  },
}

function post(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

/** Makes a request and turns any answer that is not a success into a failure. */
async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(API + path, init)
  } catch (cause) {
    throw new AnswerSourceError({ code: 'connection_lost' }, { cause })
  }
  if (response.ok) return response

  // Something between the page and the API can also answer, with a body that is not ours.
  const body: unknown = await response.json().catch(() => null)
  if (!Value.Check(ApiErrorSchema, body)) {
    const unreachable = GATEWAY_ERRORS.includes(response.status)
    throw new AnswerSourceError({ code: unreachable ? 'connection_lost' : 'internal' })
  }
  throw new AnswerSourceError({ code: body.error.code, retryAfter: body.error.retry_after })
}

async function readJson(response: Response): Promise<unknown> {
  return parseJson(await response.text())
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch (cause) {
    throw new AnswerSourceError({ code: 'unreadable' }, { cause })
  }
}

async function* answer(path: string, init: RequestInit) {
  const { body } = await request(path, init)
  if (!body) throw new AnswerSourceError({ code: 'connection_lost' })
  yield* completeAnswer(readMessages(body))
}

/** The content of each message. A network error while reading is a lost connection. */
async function* readMessages(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  try {
    for await (const data of readServerSentEvents(body)) yield parseJson(data)
  } catch (cause) {
    if (cause instanceof AnswerSourceError) throw cause
    throw new AnswerSourceError({ code: 'connection_lost' }, { cause })
  }
}
