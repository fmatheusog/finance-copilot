import type { ModelProvider } from '@finance-copilot/agent'
import { describe, expect, it } from 'vitest'
import { type Limits, UsageLimits } from './usage-limits.ts'

const limits: Limits = {
  questionsPerWindow: 2,
  windowMs: 60_000,
  concurrentPerSession: 1,
  concurrentTotal: 2,
  modelCallsPerDay: 2,
}

/** Limits with a clock that the test moves. */
function withClock(start = '2027-01-01T12:00:00Z') {
  const clock = { now: Date.parse(start) }
  return { clock, usage: new UsageLimits(limits, () => clock.now) }
}

describe('questions per session', () => {
  it('refuses the excess and says how long to wait', () => {
    const { usage, clock } = withClock()
    usage.countQuestion('a')
    clock.now += 20_000
    usage.countQuestion('a')
    expect(() => usage.countQuestion('a')).toThrow(
      expect.objectContaining({ code: 'rate_limited', retryAfter: 40 }),
    )
    // Another visitor is not affected.
    usage.countQuestion('b')

    clock.now += 40_000
    expect(() => usage.countQuestion('a')).not.toThrow()
  })
})

describe('answers at the same time', () => {
  const busy = expect.objectContaining({ code: 'busy' })

  it('allows one per session and a few in total', () => {
    const { usage } = withClock()
    const releaseA = usage.start('a')
    expect(() => usage.start('a')).toThrow(busy)
    usage.start('b')
    expect(() => usage.start('c')).toThrow(busy)
    releaseA()
    expect(() => usage.start('c')).not.toThrow()
  })

  // The end of the answer and the end of the connection both release the place.
  it('releases each place only once', () => {
    const { usage } = withClock()
    const first = usage.start('a')
    first()
    usage.start('a')
    first()
    expect(() => usage.start('a')).toThrow(busy)
  })
})

describe('calls to the model', () => {
  it('stops at the daily limit without calling the provider, and starts again the next day', async () => {
    const { usage, clock } = withClock()
    let calls = 0
    const provider: ModelProvider = {
      model: 'counter',
      async next() {
        calls += 1
        return { toolCalls: [], usage: { inputTokens: 0, outputTokens: 0 }, payload: null }
      },
    }
    const request = { system: '', tools: [], history: [] }
    // Two wrappers, as in two questions: they share the same limit.
    await usage.limitCalls(provider).next(request)
    await usage.limitCalls(provider).next(request)
    await expect(usage.limitCalls(provider).next(request)).rejects.toMatchObject({
      code: 'quota_exhausted',
    })
    expect(calls).toBe(2)

    clock.now += 24 * 60 * 60 * 1000
    await usage.limitCalls(provider).next(request)
    expect(calls).toBe(3)
  })
})
