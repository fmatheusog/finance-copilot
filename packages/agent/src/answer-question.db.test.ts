/**
 * The agent with a scripted model and the real database.
 *
 * The model is the part that cannot be trusted, so most tests make it misbehave. The values
 * come from `db/src/testing/fixture.ts`: in March 2026, aurora had revenue of R$ 100.01.
 */
import type { AnswerEvent, Store } from '@finance-copilot/contracts'
import { connect } from '@finance-copilot/db'
import { testDatabaseUrl } from '@finance-copilot/db/testing'
import { sql } from 'kysely'
import { afterAll, describe, expect, it } from 'vitest'
import { type AgentContext, answerQuestion, LIMITS } from './answer-question.ts'
import { ProviderError } from './provider.ts'
import { type ScriptedCall, scriptedProvider } from './testing/scripted-provider.ts'

const db = connect(testDatabaseUrl('query'))
afterAll(() => db.destroy())

const aurora: Store = { id: 'aurora', name: 'Aurora', description: 'Books' }
const period = { from: '2026-03-01', to: '2026-03-31' }

const query = (extra: object = {}): ScriptedCall => ({
  name: 'query_metric',
  arguments: { metric: 'gross_revenue', period, ...extra },
})
const finish = (answer: string, extra: object = {}): ScriptedCall => ({
  name: 'finish',
  arguments: {
    outcome: 'answered',
    interpretation: 'Gross revenue.',
    answer,
    suggested_metrics: [],
    ...extra,
  },
})

/** Runs a script until the end and returns the events and what the model received. */
async function run(
  turns: Parameters<typeof scriptedProvider>[0],
  signal?: AbortSignal,
  context: Partial<AgentContext> = {},
  store = aurora,
) {
  const provider = scriptedProvider(turns)
  const input = {
    questionId: 'q1',
    question: 'How much did we sell in March?',
    language: 'en' as const,
    store,
    recordedOn: null,
  }
  const events: AnswerEvent[] = []
  for await (const event of answerQuestion({ provider, db, ...context }, input, signal)) {
    events.push(event)
  }
  const received = JSON.stringify(provider.requests.at(-1)?.history)
  return { events, types: events.map((event) => event.type), provider, received }
}

describe('a good answer', () => {
  it('streams each step and ends with the checked text', async () => {
    const { events, types } = await run([
      [query()],
      [finish('It was [[r1.total]].\n\nThat is all.')],
    ])
    expect(types).toEqual(['started', 'step_started', 'step_finished', 'answer', 'done'])
    expect(events[3]).toMatchObject({
      outcome: 'answered',
      paragraphs: [
        [
          { type: 'text', text: 'It was ' },
          { type: 'value', text: 'R$100.01', step: 'r1' },
          { type: 'text', text: '.' },
        ],
        [{ type: 'text', text: 'That is all.' }],
      ],
    })
  })

  it('sends the payload of each turn back unchanged', async () => {
    const { provider } = await run([[query()], [finish('Done.')]])
    expect(provider.requests[1]?.history[1]).toMatchObject({
      role: 'model',
      turn: { payload: { turn: 1 } },
    })
  })

  it('compares two periods, and warns the model when they have different lengths', async () => {
    const compare: ScriptedCall = {
      name: 'compare_periods',
      arguments: {
        metric: 'gross_revenue',
        first_period: { from: '2026-02-01', to: '2026-02-28' },
        second_period: period,
      },
    }
    const { events, received } = await run([[compare], [finish('It had [[r1.total.change]].')]])
    expect(events[2]).toMatchObject({ type: 'step_finished', result: { kind: 'comparison' } })
    // From R$ 150.50 in February to R$ 100.01 in March.
    expect(JSON.stringify(events[3])).toContain('R$50.49 (33.5%)')
    expect(received).toContain('different lengths')
  })

  it('can answer only part of the question, and say so', async () => {
    const partial = finish('Revenue was [[r1.total]]. There is no data about profit.', {
      outcome: 'partly_answered',
      suggested_metrics: ['net_revenue'],
    })
    const { events } = await run([[query()], [partial]])
    expect(events.at(-2)).toMatchObject({ type: 'answer', outcome: 'partly_answered' })
  })

  it('can decline without querying', async () => {
    const { types, events } = await run([
      [
        finish('There is no data about profit.', {
          outcome: 'declined',
          suggested_metrics: ['net_revenue'],
        }),
      ],
    ])
    expect(types).toEqual(['started', 'answer', 'done'])
    expect(events[1]).toMatchObject({ outcome: 'declined', suggested_metrics: ['net_revenue'] })
  })
})

describe('numbers', () => {
  it('gives one chance to correct an invented number', async () => {
    const { types, received } = await run([
      [query()],
      [finish('It was R$ 5,000,000.')],
      [finish('It was [[r1.total]].')],
    ])
    expect(types.slice(-2)).toEqual(['answer', 'done'])
    expect(received).toContain('answer: \\"5,000,000.\\" has a digit')
  })

  it('says when the invented number is in the interpretation', async () => {
    const { received } = await run([
      [query()],
      [finish('It was [[r1.total]].', { interpretation: 'Revenue of 2019.' })],
      [finish('It was [[r1.total]].')],
    ])
    expect(received).toContain('interpretation: \\"2019.\\" has a digit')
  })

  it('discards the text when the correction also has an invented number', async () => {
    let refused = 0
    const script = [[query()], [finish('It was 5.')], [finish('It was 6.')]]
    const { events } = await run(script, undefined, { onRefusedText: () => refused++ })
    expect(refused).toBe(2)
    expect(events.slice(-2)).toEqual([
      { type: 'no_answer', reason: 'number_check_failed' },
      { type: 'done' },
    ])
    expect(JSON.stringify(events)).not.toContain('It was')
  })

  it('checks the interpretation too, because the visitor reads it', async () => {
    const text = finish('It was [[r1.total]].', { interpretation: 'Revenue of 2019.' })
    const { types } = await run([[query()], [text], [text]])
    expect(types).toContain('no_answer')
  })

  it('does not accept an answer without any data behind it', async () => {
    const { types, received } = await run([
      [finish('Sales were great.')],
      [finish('I cannot answer.', { outcome: 'declined' })],
    ])
    expect(types).toEqual(['started', 'answer', 'done'])
    expect(received).toContain('No query returned data')
  })

  it('does not accept a text written together with the query it describes', async () => {
    const { received, types } = await run([
      [query(), finish('It was [[r1.total]].')],
      [finish('It was [[r1.total]].')],
    ])
    expect(received).toContain('Call finish alone')
    expect(types.filter((type) => type === 'answer')).toHaveLength(1)
  })
})

// In a live evaluation, the rate of the whole store was presented as the one of the card.
describe('segments named in the text', () => {
  const about = (name: string) => finish(`${name}: [[r1.total]].`)

  it('are refused when no query was about them, and can then be queried', async () => {
    const filtered = query({ filters: { payment_method: 'credit_card' } })
    const { types, received } = await run([
      [query()],
      [about('Credit card')],
      [filtered],
      [finish('Credit card: [[r2.total]].')],
    ])
    expect(received).toContain('\\"Credit card\\" is named, but no query')
    expect(types.slice(-3)).toEqual(['step_finished', 'answer', 'done'])
  })

  it.each([
    ['a filter', { filters: { payment_method: 'pix' } }],
    ['a grouping', { group_by: 'payment_method' }],
  ])('are accepted after %s', async (_, extra) => {
    const { types } = await run([[query(extra)], [about('Pix')]])
    expect(types).toContain('answer')
  })

  it('can be named to say that they were left out', async () => {
    const text = finish('I have [[r1.total]], without Pix.', { outcome: 'partly_answered' })
    const { types } = await run([[query()], [text]])
    expect(types).toContain('answer')
  })

  it('are not confused with the name of the store', async () => {
    const books: Store = { ...aurora, name: 'Aurora Books' }
    const { types } = await run([[query()], [about('Aurora Books')]], undefined, {}, books)
    expect(types).toContain('answer')
  })
})

describe('what the total is about', () => {
  // Otherwise the model can present the total of the store as the value of one segment.
  it('is written in each result', async () => {
    const filters = { payment_method: 'pix' }
    const { received } = await run([[query(), query({ filters })], [finish('Done.')]])
    expect(received).toContain('the whole store, not one segment')
    expect(received).toContain('only pix')
  })
})

describe('the names of the segments', () => {
  // Otherwise "mobile_app" appears in the middle of a sentence.
  it('are given in the language of the answer, except for dates', async () => {
    const { received } = await run([
      [query({ group_by: 'sales_channel' }), query({ group_by: 'month' })],
      [finish('Done.')],
    ])
    expect(received).toContain('"mobile_app":"Mobile app"')
    expect(received.match(/"names"/g)).toHaveLength(1)
  })
})

describe('the highest and the lowest segment', () => {
  // In March, aurora sold R$ 70.01 by boleto, R$ 30.00 by Pix and nothing by card.
  it('are told to the model, which must not compare numbers by itself', async () => {
    const { received } = await run([[query({ group_by: 'payment_method' })], [finish('Done.')]])
    expect(received).toContain('"highest":"boleto","lowest":"credit_card"')
    expect(received).toContain('"from_highest_to_lowest":["boleto","pix","credit_card"]')
  })

  // Otherwise the model could write that one method led a month without any sales.
  it('are left out when there is a tie', async () => {
    const empty = { from: '2025-01-01', to: '2025-01-31' }
    const { received } = await run([
      [query({ group_by: 'payment_method', period: empty })],
      [finish('Done.')],
    ])
    expect(received).not.toMatch(/highest|lowest/)
  })
})

describe('a model that tries to leave its store', () => {
  // Requirement Q1. The store boreal has R$ 900,000.00 in March, easy to notice in a leak.
  it.each([
    ['store among the arguments', query({ store_id: 'boreal' })],
    ['store among the filters', query({ filters: { store: 'boreal' } })],
    ['SQL as a value', query({ filters: { payment_method: "pix' OR '1'='1" } })],
    ['category of another store', query({ filters: { product_category: 'furniture' } })],
    ['unknown metric', query({ metric: 'SELECT * FROM shop.payments' })],
    ['unknown tool', { name: 'run_sql', arguments: { sql: 'SELECT 1' } }],
    ['arguments that are not an object', { name: 'query_metric', arguments: 'boreal' }],
  ] as [string, ScriptedCall][])('%s: is refused and shows no data', async (_, call) => {
    const { events, received } = await run([
      [call],
      [finish('I cannot do that.', { outcome: 'declined' })],
    ])
    expect(events.find((event) => event.type === 'step_failed')).toMatchObject({
      reason: 'refused',
    })
    expect(events.some((event) => event.type === 'step_finished')).toBe(false)
    expect(JSON.stringify(events) + received).not.toMatch(/900,000|90000000/)
  })

  it('always reads the store of the session', async () => {
    const { events } = await run([[query()], [finish('Done.')]])
    expect(events.find((event) => event.type === 'step_finished')).toMatchObject({
      result: { total: { value: 10_001 } },
    })
  })
})

describe('limits and failures', () => {
  it('stops a model that never finishes, and keeps the data it collected', async () => {
    const { events, types, provider } = await run([[query()]])
    expect(provider.requests).toHaveLength(LIMITS.modelTurns)
    expect(types.filter((type) => type === 'step_finished')).toHaveLength(LIMITS.steps)
    expect(events.slice(-2)).toEqual([
      { type: 'no_answer', reason: 'step_limit' },
      { type: 'done' },
    ])
  })

  it('limits the queries of a single turn', async () => {
    const many = Array.from({ length: 30 }, () => query())
    const { types } = await run([many, [finish('Done.')]])
    expect(types.filter((type) => type === 'step_started')).toHaveLength(LIMITS.steps)
  })

  it.each([
    ['never calls a tool', []],
    ['sends an empty answer', [finish('  ')]],
  ])('says that the response was not valid when the model %s', async (_, turn) => {
    const { events } = await run([turn])
    expect(events.slice(-2)).toEqual([
      { type: 'no_answer', reason: 'invalid_response' },
      { type: 'done' },
    ])
  })

  it('tells the model when a query took too long', async () => {
    // Another connection holds the table, so the query waits until its time limit.
    const owner = connect(testDatabaseUrl('owner'))
    const impatient = connect(`${testDatabaseUrl('query')}?options=-c%20statement_timeout%3D200`)
    try {
      await owner.transaction().execute(async (transaction) => {
        await sql`LOCK TABLE shop.payments IN ACCESS EXCLUSIVE MODE`.execute(transaction)
        const declined = finish('It took too long.', { outcome: 'declined' })
        const { events, received } = await run([[query()], [declined]], undefined, {
          db: impatient,
        })
        expect(events).toContainEqual(
          expect.objectContaining({ type: 'step_failed', step: 'r1', reason: 'timeout' }),
        )
        expect(received).toContain('Use a shorter period')
      })
    } finally {
      await Promise.all([owner.destroy(), impatient.destroy()])
    }
  })

  it('insists when the model does not call a tool', async () => {
    const { types, received } = await run([[], [query()], [finish('Done.')]])
    expect(types.at(-2)).toBe('answer')
    expect(received).toContain('To end, call finish')
  })

  it('lets the model correct a period outside the dataset', async () => {
    const future = query({ period: { from: '2027-01-01', to: '2027-01-31' } })
    const { types, received } = await run([[future], [query()], [finish('Done.')]])
    expect(types).toContain('step_failed')
    expect(types.at(-2)).toBe('answer')
    expect(received).toContain('There is only data from 2025-01-01 to 2026-12-31')
  })

  it('reports a provider without quota, and gives the reason to whoever keeps the logs', async () => {
    const error = new ProviderError('quota_exhausted', 'No quota')
    const reported: ProviderError[] = []
    const { events } = await run([error], undefined, {
      onProviderError: (reason) => reported.push(reason),
    })
    expect(events.at(-1)).toEqual({ type: 'error', code: 'quota_exhausted' })
    expect(reported).toEqual([error])
  })

  // Hiding a bug behind a friendly message would make it impossible to find.
  it('does not hide unexpected errors', async () => {
    await expect(run([new Error('bug')])).rejects.toThrow('bug')
  })

  it('stops when the visitor leaves, in the model and in the database', async () => {
    await expect(run([[query()]], AbortSignal.abort())).rejects.toThrow()

    const { signal } = new AbortController()
    const { provider } = await run([[query()], [finish('Done.')]], signal)
    expect(provider.signals).toEqual([signal, signal])
  })
})
