import type { AnswerEvent } from '@finance-copilot/contracts'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { eventsOf, STATUS } from '../testing/synthetic-answers.ts'
import { apiSource } from './api-source.ts'

const fetchMock = vi.fn<typeof fetch>()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

const { signal } = new AbortController()
const question = { question: 'How much?', language: 'en' } as const
const streamed = (events: unknown[]) =>
  new Response(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''))

/** Reads an answer to its end, and returns the failure if there is one. */
async function play(events: AsyncIterable<AnswerEvent>) {
  const received: AnswerEvent[] = []
  try {
    for await (const event of events) received.push(event)
  } catch (error) {
    return { received, error }
  }
  return { received }
}

describe('asking', () => {
  it('sends the question without a store and gives the events in order', async () => {
    const events = eventsOf('card-drop-en', null)
    fetchMock.mockResolvedValue(streamed(events))

    expect(await play(apiSource.ask(question, signal))).toEqual({ received: events })
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('/api/v1/questions')
    expect(JSON.parse(String(init?.body))).toEqual(question)
  })

  it('treats a stream without an end as a lost connection', async () => {
    const events = eventsOf('card-drop-en').slice(0, 3)
    fetchMock.mockResolvedValue(streamed(events))

    const { received, error } = await play(apiSource.askSample('card-drop-en', signal))
    expect(received).toEqual(events)
    expect(error).toMatchObject({ failure: { code: 'connection_lost' } })
  })

  it('treats a network error in the middle as a lost connection', async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new TypeError('network error'))
      },
    })
    fetchMock.mockResolvedValue(new Response(body))
    const { error } = await play(apiSource.ask(question, signal))
    expect(error).toMatchObject({ failure: { code: 'connection_lost' } })
  })

  it('refuses an event that does not follow the contract', async () => {
    fetchMock.mockResolvedValue(streamed([{ type: 'answer', html: '<b>1</b>' }]))
    const { received, error } = await play(apiSource.ask(question, signal))
    expect(received).toEqual([])
    expect(error).toMatchObject({ failure: { code: 'unreadable' } })
  })

  it('gives the code and the waiting time of an error before the stream', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: { code: 'rate_limited', message: 'Slow down', retry_after: 30 } },
        { status: 429 },
      ),
    )
    const { error } = await play(apiSource.ask(question, signal))
    expect(error).toMatchObject({ failure: { code: 'rate_limited', retryAfter: 30 } })
  })
})

// The API also uses 503, with a body that says what is unavailable.
it('reads the code of the API before looking at the status', async () => {
  fetchMock.mockResolvedValue(
    Response.json({ error: { code: 'live_unavailable', message: 'No key' } }, { status: 503 }),
  )
  const { error } = await play(apiSource.ask(question, signal))
  expect(error).toMatchObject({ failure: { code: 'live_unavailable' } })
})

describe('other requests', () => {
  it('reads the status', async () => {
    fetchMock.mockResolvedValue(Response.json(STATUS))
    expect(await apiSource.status()).toEqual(STATUS)
  })

  it('selects the store in the session', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await apiSource.selectStore('cedro')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/session',
      expect.objectContaining({ method: 'POST', body: '{"store":"cedro"}' }),
    )
  })

  it.each([
    ['the API is off', () => Promise.reject(new TypeError('fetch failed')), 'connection_lost'],
    ['only the proxy answers', async () => new Response('', { status: 502 }), 'connection_lost'],
    ['the error is not ours', async () => new Response('Oops', { status: 500 }), 'internal'],
    ['the format is unknown', async () => Response.json({ stores: 3 }), 'unreadable'],
  ])('fails when %s', async (_, respond, code) => {
    fetchMock.mockImplementation(respond)
    await expect(apiSource.status()).rejects.toMatchObject({ failure: { code } })
  })
})
