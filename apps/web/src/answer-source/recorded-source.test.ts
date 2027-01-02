import { beforeEach, describe, expect, it, vi } from 'vitest'
import { eventsOf, STATUS, SYNTHETIC_ANSWERS } from '../testing/synthetic-answers.ts'
import { createRecordedSource } from './recorded-source.ts'

const samples = SYNTHETIC_ANSWERS.map(({ sample }) => sample)
let files: Record<string, unknown>

beforeEach(() => {
  files = {
    '/finance-copilot/demo/index.json': { ...STATUS, live_model: null, samples },
    '/finance-copilot/demo/answers/card-drop-en.json': { events: eventsOf('card-drop-en') },
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url in files ? Response.json(files[url]) : new Response('Not found', { status: 404 }),
    ),
  )
})

const createSource = (delay = 0) =>
  createRecordedSource({ folder: '/finance-copilot/demo/', delay })
const { signal } = new AbortController()

describe('recorded source', () => {
  it('gives the stores, and only the samples of the selected one', async () => {
    const source = createSource()
    expect(await source.status()).toEqual({ ...STATUS, live_model: null })
    await source.selectStore('boreal')
    const stores = (await source.samples()).map((sample) => sample.store)
    expect(new Set(stores)).toEqual(new Set(['boreal']))
  })

  it('plays the recorded events in order', async () => {
    const events = await Array.fromAsync(createSource().askSample('card-drop-en', signal))
    expect(events).toEqual(eventsOf('card-drop-en'))
  })

  it('stops playing when the visitor leaves', async () => {
    const controller = new AbortController()
    const events = createSource(60_000).askSample('card-drop-en', controller.signal)
    const next = events[Symbol.asyncIterator]().next()
    controller.abort()
    await expect(next).rejects.toThrow()
  })

  it('says that a recording is missing, and tries again when asked', async () => {
    const index = files['/finance-copilot/demo/index.json']
    files = {}
    const source = createSource()
    await expect(source.status()).rejects.toMatchObject({
      failure: { code: 'recordings_missing' },
    })
    files = { '/finance-copilot/demo/index.json': index }
    await expect(source.status()).resolves.toBeDefined()
  })

  // A development server answers any address with the page itself.
  it('does not take a page for a recording', async () => {
    vi.stubGlobal(
      'fetch',
      async () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }),
    )
    await expect(createSource().status()).rejects.toMatchObject({
      failure: { code: 'recordings_missing' },
    })
  })

  it('refuses a recording that was cut', async () => {
    files['/finance-copilot/demo/answers/card-drop-en.json'] = {
      events: eventsOf('card-drop-en').slice(0, -1),
    }
    await expect(
      Array.fromAsync(createSource().askSample('card-drop-en', signal)),
    ).rejects.toMatchObject({ failure: { code: 'connection_lost' } })
  })

  it('never answers a free question', async () => {
    const answer = createSource().ask({ question: 'How much?', language: 'en' }, signal)
    await expect(Array.fromAsync(answer)).rejects.toMatchObject({
      failure: { code: 'live_unavailable' },
    })
  })
})
