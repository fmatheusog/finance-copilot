/**
 * Where answers come from.
 *
 * The page knows only this interface. The local system implements it with the API and the
 * public demo with recorded files, so both show exactly the same interface (ADR 0007).
 */
import type {
  AnswerEvent,
  ApiError,
  Question,
  Sample,
  Status,
  StoreId,
} from '@finance-copilot/contracts'

export interface AnswerSource {
  /** `recorded` is the public demo, which never accepts a free question. */
  readonly kind: 'api' | 'recorded'
  status(): Promise<Status>
  /** Every later call is about this store. The questions never name one (ADR 0009). */
  selectStore(store: StoreId): Promise<void>
  /** Questions of the selected store that have a recorded answer. */
  samples(): Promise<Sample[]>
  /**
   * The events of an answer, already validated. The last one is always `done` or `error`:
   * anything else throws an `AnswerSourceError`.
   */
  ask(question: Question, signal: AbortSignal): AsyncIterable<AnswerEvent>
  askSample(id: string, signal: AbortSignal): AsyncIterable<AnswerEvent>
}

/** Everything that can go wrong, in the words of the API plus what only the browser sees. */
export type FailureCode =
  | ApiError['error']['code']
  | Extract<AnswerEvent, { type: 'error' }>['code']
  /** The network failed, or the stream ended in the middle of an answer. */
  | 'connection_lost'
  /** The demo was published without this recording. */
  | 'recordings_missing'
  /** The data does not follow the contract, so nothing of it can be trusted. */
  | 'unreadable'

export interface Failure {
  code: FailureCode
  /** Seconds to wait, when the code is `rate_limited`. */
  retryAfter?: number | undefined
}

/** The only error that a source throws on purpose. */
export class AnswerSourceError extends Error {
  readonly failure: Failure

  constructor(failure: Failure, options?: ErrorOptions) {
    super(`Answer source failed: ${failure.code}`, options)
    this.name = 'AnswerSourceError'
    this.failure = failure
  }
}

/** Turns anything thrown into a failure that the page can explain. */
export function toFailure(error: unknown): Failure {
  return error instanceof AnswerSourceError ? error.failure : { code: 'internal' }
}
