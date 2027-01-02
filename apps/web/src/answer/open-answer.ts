/**
 * Opens an answer, and solves by itself the refusals that the visitor did not cause.
 *
 * The API gives these codes only before the first event. Asking again is then safe: no model
 * was called, and nothing is on screen yet.
 */
import type { AnswerEvent } from '@finance-copilot/contracts'
import { toFailure } from '../answer-source/answer-source.ts'
import { wait } from '../wait.ts'

/**
 * Pauses before asking again while another answer is in progress, in milliseconds. It is
 * usually the one that this question replaces, which ends as soon as its query stops.
 */
export const BUSY_PAUSES = [250, 500, 1000]

export async function* openAnswer(
  open: (signal: AbortSignal) => AsyncIterable<AnswerEvent>,
  signal: AbortSignal,
): AsyncGenerator<AnswerEvent> {
  const pauses = [...BUSY_PAUSES]
  while (true) {
    try {
      yield* open(signal)
      return
    } catch (error) {
      const pause = toFailure(error).code === 'busy' ? pauses.shift() : undefined
      if (pause === undefined) throw error
      await wait(pause, signal)
    }
  }
}
