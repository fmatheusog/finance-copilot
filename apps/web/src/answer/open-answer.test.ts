import type { AnswerEvent } from '@finance-copilot/contracts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AnswerSourceError, type FailureCode } from '../answer-source/answer-source.ts'
import { eventsOf } from '../testing/synthetic-answers.ts'
import { BUSY_PAUSES, openAnswer } from './open-answer.ts'

beforeEach(() => {
  renewSession.mockClear()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

const events = eventsOf('declined')
const renewSession = vi.fn(async () => {})

/** Refuses with each code, in order, and then answers. */
function refuse(...codes: FailureCode[]) {
  return vi.fn(async function* (_signal: AbortSignal): AsyncGenerator<AnswerEvent> {
    const code = codes.shift()
    if (code) throw new AnswerSourceError({ code })
    yield* events
  })
}

/** Reads an answer to its end, and returns the error if there is one. */
const read = (answer: AsyncIterable<AnswerEvent>) =>
  Array.fromAsync(answer).catch((error: unknown) => error)

it('asks again after each pause while another answer is in progress', async () => {
  const open = refuse('busy', 'busy', 'busy')
  const answer = read(openAnswer({ open, renewSession }, new AbortController().signal))
  await vi.advanceTimersByTimeAsync(249)
  expect(open).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(open).toHaveBeenCalledTimes(2)
  await vi.runAllTimersAsync()
  expect(await answer).toEqual(events)
})

it('gives up after the last pause', async () => {
  const open = refuse('busy', 'busy', 'busy', 'busy')
  const answer = read(openAnswer({ open, renewSession }, new AbortController().signal))
  await vi.runAllTimersAsync()
  expect(await answer).toMatchObject({ failure: { code: 'busy' } })
  expect(open).toHaveBeenCalledTimes(1 + BUSY_PAUSES.length)
})

it('does not ask again when the visitor leaves during a pause', async () => {
  const open = refuse('busy')
  const controller = new AbortController()
  const answer = read(openAnswer({ open, renewSession }, controller.signal))
  await vi.advanceTimersByTimeAsync(100)
  controller.abort()
  await vi.runAllTimersAsync()
  expect(await answer).toBe(controller.signal.reason)
  expect(open).toHaveBeenCalledOnce()
})

it('selects the store again when the session expired, and asks once more', async () => {
  const open = refuse('no_session')
  const answer = openAnswer({ open, renewSession }, new AbortController().signal)
  expect(await read(answer)).toEqual(events)
  expect(renewSession).toHaveBeenCalledOnce()
})

it('explains the problem when the new session is refused too', async () => {
  const open = refuse('no_session', 'no_session')
  const answer = openAnswer({ open, renewSession }, new AbortController().signal)
  expect(await read(answer)).toMatchObject({ failure: { code: 'no_session' } })
  expect(renewSession).toHaveBeenCalledOnce()
  expect(open).toHaveBeenCalledTimes(2)
})

it('explains why the store could not be selected again', async () => {
  renewSession.mockRejectedValueOnce(new AnswerSourceError({ code: 'connection_lost' }))
  const open = refuse('no_session')
  const answer = openAnswer({ open, renewSession }, new AbortController().signal)
  expect(await read(answer)).toMatchObject({ failure: { code: 'connection_lost' } })
  expect(open).toHaveBeenCalledOnce()
})

// Waiting does not help with a limit of minutes, and an answer that started cost a call.
it.each(['rate_limited', 'connection_lost', 'internal'] as const)(
  'does not repeat a question after %s',
  async (code) => {
    const open = refuse(code)
    const answer = read(openAnswer({ open, renewSession }, new AbortController().signal))
    await vi.runAllTimersAsync()
    expect(await answer).toMatchObject({ failure: { code } })
    expect(open).toHaveBeenCalledOnce()
  },
)
