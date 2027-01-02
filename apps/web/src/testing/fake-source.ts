import type { AnswerEvent, Sample, Status, StoreId } from '@finance-copilot/contracts'
import { vi } from 'vitest'
import {
  type AnswerSource,
  AnswerSourceError,
  type Failure,
} from '../answer-source/answer-source.ts'
import { STATUS, SYNTHETIC_ANSWERS } from './synthetic-answers.ts'

/**
 * An answer source controlled by the test, which decides when each event arrives.
 *
 * It follows the same interface as the real ones, so the tests use the page as a visitor
 * would, without a network.
 */
export function createFakeSource(
  options: { kind?: AnswerSource['kind']; status?: Partial<Status> } = {},
) {
  let store: StoreId = 'aurora'
  /** One for each answer asked for, in the same order as `signals`. */
  const deliveries: ((next: AnswerEvent | Failure) => void)[] = []
  /** Signals of the answers asked for, in order. An aborted one was canceled by the page. */
  const signals: AbortSignal[] = []

  async function* listen(signal: AbortSignal): AsyncGenerator<AnswerEvent> {
    signals.push(signal)
    const waiting: (AnswerEvent | Failure)[] = []
    let wake = () => {}
    deliveries.push((next) => {
      waiting.push(next)
      wake()
    })
    while (true) {
      const next = waiting.shift()
      if (!next) {
        await new Promise<void>((resolve) => {
          wake = resolve
        })
      } else if ('type' in next) {
        yield next
        if (next.type === 'done' || next.type === 'error') return
      } else {
        throw new AnswerSourceError(next)
      }
    }
  }

  const source = {
    kind: options.kind ?? 'api',
    status: vi.fn(async () => ({ ...STATUS, ...options.status })),
    selectStore: vi.fn(async (selected: StoreId) => {
      store = selected
    }),
    samples: vi.fn(
      async (): Promise<Sample[]> =>
        SYNTHETIC_ANSWERS.map(({ sample }) => sample).filter((sample) => sample.store === store),
    ),
    ask: vi.fn((_question, signal) => listen(signal)),
    askSample: vi.fn((_id, signal) => listen(signal)),
  } satisfies AnswerSource

  return {
    source,
    signals,
    /** Sends events, or a failure, to the answer that is on screen. */
    send(...events: (AnswerEvent | Failure)[]) {
      for (const event of events) deliveries.at(-1)?.(event)
    },
    /**
     * Sends events to one of the answers, counting from zero. A canceled answer also receives
     * them, like the last events of a connection that is still closing.
     */
    sendTo(answer: number, ...events: (AnswerEvent | Failure)[]) {
      for (const event of events) deliveries[answer]?.(event)
    },
  }
}
