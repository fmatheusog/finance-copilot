/**
 * The API with the real database and a scripted model, without a network port except where
 * the test needs to cut a connection.
 *
 * In the fixture, aurora had R$ 100.01 of revenue in March 2026 and boreal R$ 900,000.00.
 */
import type { ModelProvider, ModelTurn, Recording } from '@finance-copilot/agent'
import { ProviderError } from '@finance-copilot/agent'
import type { AnswerEvent, StoreId } from '@finance-copilot/contracts'
import { connect } from '@finance-copilot/db'
import { testDatabaseUrl } from '@finance-copilot/db/testing'
import { afterAll, describe, expect, it, onTestFinished } from 'vitest'
import { type App, buildApp, type Dependencies } from './app.ts'
import { DEFAULT_LIMITS, UsageLimits } from './usage-limits.ts'

const db = connect(testDatabaseUrl('query'))
const audit = connect(testDatabaseUrl('audit'))
// Only the owner can read the audit log, so the tests check it with this role.
const owner = connect(testDatabaseUrl('owner'))
afterAll(() => Promise.all([db.destroy(), audit.destroy(), owner.destroy()]))

const march = { from: '2026-03-01', to: '2026-03-31' }

/** The two turns of a good answer: a query and the text about it. */
const turns: Recording['turns'] = [
  {
    toolCalls: [
      { id: '1', name: 'query_metric', arguments: { metric: 'gross_revenue', period: march } },
    ],
    usage: { inputTokens: 100, outputTokens: 10 },
  },
  {
    toolCalls: [
      {
        id: '2',
        name: 'finish',
        arguments: {
          outcome: 'answered',
          interpretation: 'Gross revenue.',
          answer: 'It was [[r1.total]].',
          suggested_metrics: [],
        },
      },
    ],
    usage: { inputTokens: 200, outputTokens: 20 },
  },
]

/** A live model that always answers with the turns above, for any number of questions. */
const goodModel: ModelProvider = {
  model: 'scripted',
  async next({ history }): Promise<ModelTurn> {
    const turn = turns[history.filter(({ role }) => role === 'model').length]
    if (!turn) throw new Error('The script ended')
    return { ...turn, payload: null }
  },
}
const failingModel = (error: Error): ModelProvider => ({
  model: 'scripted',
  next: () => Promise.reject(error),
})

const sample: Recording = {
  id: 'revenue-march',
  store: 'aurora',
  language: 'en',
  question: 'How much did we sell in March?',
  model: 'recorded-model',
  recorded_on: '2027-01-02',
  turns,
}

async function start(changes: Partial<Dependencies> = {}): Promise<App> {
  const app = await buildApp({
    config: { sessionSecret: 'x'.repeat(32), allowedHosts: ['localhost', '127.0.0.1'] },
    db,
    audit,
    liveProvider: goodModel,
    samples: new Map([[sample.id, sample]]),
    limits: new UsageLimits(),
    ...changes,
  })
  onTestFinished(() => app.close())
  return app
}

/** Chooses a store and returns the cookie. */
async function signIn(app: App, store: StoreId = 'aurora', cookie = ''): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/session',
    headers: { cookie },
    payload: { store },
  })
  expect(response.statusCode).toBe(204)
  return String(response.headers['set-cookie']).split(';')[0] ?? ''
}

const ask = (app: App, cookie: string, extra: object = {}) =>
  app.inject({
    method: 'POST',
    url: '/api/v1/questions',
    headers: { cookie },
    payload: { question: 'How much?', language: 'en', ...extra },
  })

/** Reads a whole stream. Fails if a line is not in the agreed format. */
function readEvents(body: string): AnswerEvent[] {
  return body
    .split('\n\n')
    .filter(Boolean)
    .map((block) => {
      expect(block).toMatch(/^data: [^\n]+$/)
      return JSON.parse(block.slice('data: '.length)) as AnswerEvent
    })
}

const findEntry = (id: string) =>
  owner.selectFrom('audit.questions').selectAll().where('id', '=', id).executeTakeFirst()

const startedId = (events: AnswerEvent[]) => {
  const [started] = events
  if (started?.type !== 'started') throw new Error('The stream did not start')
  return started.question_id
}

describe('asking a question', () => {
  it('streams the answer and keeps an audit entry', async () => {
    const app = await start()
    const response = await ask(app, await signIn(app))
    expect(response.headers['content-type']).toContain('text/event-stream')
    const events = readEvents(response.body)
    expect(events.map(({ type }) => type)).toEqual([
      'started',
      'step_started',
      'step_finished',
      'answer',
      'done',
    ])
    expect(await findEntry(startedId(events))).toMatchObject({
      store_id: 'aurora',
      question: 'How much?',
      outcome: 'answered',
      input_tokens: 300,
      output_tokens: 30,
      tool_calls: [{ step: 'r1', tool: 'query_metric' }],
    })
  })

  it('explains when there is no key', async () => {
    const app = await start({ liveProvider: null })
    const response = await ask(app, await signIn(app))
    expect(response.statusCode).toBe(503)
    expect(response.json()).toMatchObject({ error: { code: 'live_unavailable' } })
  })

  it('reports a model without quota inside the stream', async () => {
    const app = await start({
      liveProvider: failingModel(new ProviderError('quota_exhausted', '')),
    })
    const events = readEvents((await ask(app, await signIn(app))).body)
    expect(events.at(-1)).toEqual({ type: 'error', code: 'quota_exhausted' })
    expect(await findEntry(startedId(events))).toMatchObject({ outcome: 'quota_exhausted' })
  })

  it('never shows the details of an unexpected error', async () => {
    const app = await start({ liveProvider: failingModel(new Error('password=secret')) })
    const { body } = await ask(app, await signIn(app))
    expect(readEvents(body).at(-1)).toEqual({ type: 'error', code: 'internal' })
    expect(body).not.toContain('secret')
  })

  it('still delivers the answer when the audit log fails', async () => {
    // The query role has no access to the audit log, so every entry fails.
    const app = await start({ audit: db })
    expect(readEvents((await ask(app, await signIn(app))).body).at(-1)).toEqual({ type: 'done' })
  })
})

describe('the store of the session', () => {
  it('is the only one that is read, and follows a change of store', async () => {
    const app = await start()
    const aurora = await signIn(app)
    expect((await ask(app, aurora)).body).toContain('"value":10001')

    const boreal = await signIn(app, 'boreal', aurora)
    const { body } = await ask(app, boreal)
    expect(body).toContain('"value":90000000')
    expect(body).not.toContain('"value":10001')
  })

  // Requirement Q1. If the property were ignored, a caller could believe it had worked.
  it.each([['store'], ['store_id']])('cannot be sent with the question as %s', async (name) => {
    const app = await start()
    const response = await ask(app, await signIn(app), { [name]: 'boreal' })
    expect(response.statusCode).toBe(400)
  })

  it('cannot be changed by editing the cookie', async () => {
    const app = await start()
    const cookie = (await signIn(app)).replace('aurora', 'boreal')
    expect((await ask(app, cookie)).json()).toMatchObject({ error: { code: 'no_session' } })
  })

  it('is required', async () => {
    const app = await start()
    expect((await ask(app, '')).statusCode).toBe(401)
    expect((await app.inject('/api/v1/samples')).statusCode).toBe(401)
  })

  it('must exist', async () => {
    const app = await start()
    const payload = { store: 'atlantis' }
    const response = await app.inject({ method: 'POST', url: '/api/v1/session', payload })
    expect(response.statusCode).toBe(400)
  })
})

describe('samples', () => {
  const play = (app: App, cookie: string, id: string) =>
    app.inject({ method: 'POST', url: `/api/v1/samples/${id}/answers`, headers: { cookie } })

  it('query the database again and say when they were recorded', async () => {
    const app = await start({ liveProvider: null })
    const events = readEvents((await play(app, await signIn(app), sample.id)).body)
    expect(events[0]).toMatchObject({ model: 'recorded-model', recorded_on: '2027-01-02' })
    expect(JSON.stringify(events[3])).toContain('R$100.01')
  })

  it('are only offered and played in their own store', async () => {
    const app = await start()
    const aurora = await signIn(app)
    const list = (cookie: string) => app.inject({ url: '/api/v1/samples', headers: { cookie } })
    expect((await list(aurora)).json()).toEqual([
      { id: sample.id, store: 'aurora', language: 'en', question: sample.question },
    ])

    const boreal = await signIn(app, 'boreal')
    expect((await list(boreal)).json()).toEqual([])
    expect((await play(app, boreal, sample.id)).statusCode).toBe(404)
  })
})

describe('limits', () => {
  it('say how long to wait, and do not apply to samples', async () => {
    const app = await start({
      limits: new UsageLimits({ ...DEFAULT_LIMITS, questionsPerWindow: 1 }),
    })
    const cookie = await signIn(app)
    await ask(app, cookie)
    const refused = await ask(app, cookie)
    expect(refused.statusCode).toBe(429)
    expect(refused.json()).toMatchObject({
      error: { code: 'rate_limited', retry_after: expect.any(Number) },
    })
    const url = `/api/v1/samples/${sample.id}/answers`
    const played = await app.inject({ method: 'POST', url, headers: { cookie } })
    expect(played.statusCode).toBe(200)
  })

  // Otherwise, changing the store would be a way to get more questions.
  it('stay the same when the visitor changes the store', async () => {
    const app = await start({
      limits: new UsageLimits({ ...DEFAULT_LIMITS, questionsPerWindow: 1 }),
    })
    const aurora = await signIn(app)
    await ask(app, aurora)
    expect((await ask(app, await signIn(app, 'boreal', aurora))).statusCode).toBe(429)
  })
})

describe('a visitor who leaves', () => {
  it('cancels the model call, frees the place and leaves an audit entry', async () => {
    const waiting = Promise.withResolvers<AbortSignal | undefined>()
    const slowModel: ModelProvider = {
      model: 'slow',
      next: (_, signal) => {
        waiting.resolve(signal)
        return new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(signal.reason))
        })
      },
    }
    const app = await start({ liveProvider: slowModel })
    const cookie = await signIn(app)
    // Cutting a connection needs a real one.
    const address = await app.listen({ host: '127.0.0.1', port: 0 })
    const browser = new AbortController()
    const response = await fetch(`${address}/api/v1/questions`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'How much?', language: 'en' }),
      signal: browser.signal,
    })
    const first = await response.body?.getReader().read()
    const id = startedId(readEvents(new TextDecoder().decode(first?.value)))

    const signal = await waiting.promise
    expect(signal?.aborted).toBe(false)
    browser.abort()
    await expect.poll(() => signal?.aborted).toBe(true)
    await expect.poll(() => findEntry(id)).toMatchObject({ outcome: 'canceled' })

    // The session can only have one answer at a time, so this proves it was released.
    const url = `/api/v1/samples/${sample.id}/answers`
    const played = await app.inject({ method: 'POST', url, headers: { cookie } })
    expect(played.statusCode).toBe(200)
  })
})

describe('requests from other websites', () => {
  it.each([
    ['a page of another site', { origin: 'https://attacker.example' }],
    ['a page without an address', { origin: 'null' }],
    ['another name for this machine', { host: 'attacker.example' }],
  ])('%s: is refused', async (_, headers) => {
    const app = await start()
    expect((await app.inject({ url: '/api/v1/status', headers })).statusCode).toBe(400)
  })

  it('accepts its own page, on any port', async () => {
    const app = await start()
    const headers = { host: 'localhost:4131', origin: 'http://localhost:4130' }
    expect((await app.inject({ url: '/api/v1/status', headers })).json()).toMatchObject({
      live_model: 'scripted',
      stores: [{ id: 'aurora' }, { id: 'boreal' }, { id: 'cedro' }],
    })
  })
})

describe('errors', () => {
  it('always have the same format', async () => {
    const app = await start()
    const requests = [
      { url: '/nothing' },
      {
        url: '/api/v1/session',
        method: 'POST',
        payload: '{',
        headers: { 'content-type': 'application/json' },
      },
      { url: '/api/v1/session', method: 'POST', payload: { store: 'x'.repeat(10_000) } },
    ] as const
    for (const request of requests) {
      const response = await app.inject(request)
      expect(response.statusCode).toBeGreaterThanOrEqual(400)
      expect(response.statusCode).toBeLessThan(500)
      expect(response.json()).toEqual({
        error: { code: expect.any(String), message: expect.any(String) },
      })
    }
  })
})
