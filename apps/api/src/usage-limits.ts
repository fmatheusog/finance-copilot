/**
 * Limits that keep one visitor, or one mistake, from using all the free quota.
 *
 * They are kept in memory, because the system has a single process. A restart resets them,
 * and the provider's own limit remains as the last barrier.
 */
import type { ModelProvider } from '@finance-copilot/agent'
import { ProviderError } from '@finance-copilot/agent'
import { HttpError } from './errors.ts'

export interface Limits {
  /** Live questions of one session inside the window. */
  questionsPerWindow: number
  windowMs: number
  /** Answers being produced at the same time, in one session and in total. */
  concurrentPerSession: number
  concurrentTotal: number
  /** Calls to the model in one day, for all sessions. A question makes from 1 to 8. */
  modelCallsPerDay: number
}

export const DEFAULT_LIMITS: Limits = {
  questionsPerWindow: 10,
  windowMs: 10 * 60_000,
  concurrentPerSession: 1,
  concurrentTotal: 4,
  modelCallsPerDay: 400,
}

export class UsageLimits {
  readonly #limits: Limits
  readonly #now: () => number
  /** Times of the recent live questions of each session. */
  readonly #recent = new Map<string, number[]>()
  /** Answers in progress in each session. */
  readonly #running = new Map<string, number>()
  #day = ''
  #callsToday = 0

  /** `now` is replaced in tests, to move the clock without waiting. */
  constructor(limits: Limits = DEFAULT_LIMITS, now: () => number = Date.now) {
    this.#limits = limits
    this.#now = now
  }

  /**
   * Reserves a place for an answer and returns the function that releases it. The caller
   * must always call it, also when the answer fails.
   */
  start(sessionId: string): () => void {
    const inSession = this.#running.get(sessionId) ?? 0
    const total = [...this.#running.values()].reduce((sum, count) => sum + count, 0)
    if (inSession >= this.#limits.concurrentPerSession || total >= this.#limits.concurrentTotal) {
      throw new HttpError('rate_limited', 'Another answer is still in progress', 5)
    }
    this.#running.set(sessionId, inSession + 1)

    let released = false
    return () => {
      // Releasing twice would let one extra answer run.
      if (released) return
      released = true
      const left = (this.#running.get(sessionId) ?? 1) - 1
      if (left > 0) this.#running.set(sessionId, left)
      else this.#running.delete(sessionId)
    }
  }

  /** Counts a live question, or refuses it and says how long to wait. */
  countQuestion(sessionId: string): void {
    const now = this.#now()
    const { questionsPerWindow, windowMs } = this.#limits
    // Forgets sessions that have not asked recently, so that the list does not grow forever.
    for (const [id, times] of this.#recent) {
      if ((times.at(-1) ?? 0) <= now - windowMs) this.#recent.delete(id)
    }
    const times = (this.#recent.get(sessionId) ?? []).filter((time) => time > now - windowMs)
    const [oldest] = times
    if (oldest !== undefined && times.length >= questionsPerWindow) {
      const seconds = Math.ceil((oldest + windowMs - now) / 1000)
      throw new HttpError('rate_limited', 'Too many questions', seconds)
    }
    this.#recent.set(sessionId, [...times, now])
  }

  /** Wraps a provider so that each call counts for the daily limit. */
  limitCalls(provider: ModelProvider): ModelProvider {
    return {
      model: provider.model,
      next: async (request, signal) => {
        const today = new Date(this.#now()).toISOString().slice(0, 10)
        if (today !== this.#day) {
          this.#day = today
          this.#callsToday = 0
        }
        // For the visitor it is the same as the provider's own limit: come back tomorrow.
        if (this.#callsToday >= this.#limits.modelCallsPerDay) {
          throw new ProviderError('quota_exhausted', 'The daily limit of this server was reached')
        }
        this.#callsToday += 1
        return provider.next(request, signal)
      },
    }
  }
}
