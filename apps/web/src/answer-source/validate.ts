/**
 * Checks of everything that enters the page.
 *
 * After this point the code trusts the types of the contracts. An API of another version,
 * or a file changed by hand, stops here with a clear failure, and not as an error in the
 * middle of a chart.
 */
import { type AnswerEvent, AnswerEventSchema } from '@finance-copilot/contracts'
import type { Static, TSchema } from 'typebox'
import { Value } from 'typebox/value'
import { AnswerSourceError } from './answer-source.ts'

/** Returns the value with the type of the schema, or throws. */
export function validate<Schema extends TSchema>(schema: Schema, value: unknown): Static<Schema> {
  if (!Value.Check(schema, value)) throw new AnswerSourceError({ code: 'unreadable' })
  return value
}

/**
 * Validates the events of an answer and makes sure that it has an end.
 *
 * Without a `done` or an `error`, the answer was cut and must not look complete.
 */
export async function* completeAnswer(
  events: AsyncIterable<unknown> | Iterable<unknown>,
): AsyncGenerator<AnswerEvent> {
  for await (const value of events) {
    const event = validate(AnswerEventSchema, value)
    yield event
    if (event.type === 'done' || event.type === 'error') return
  }
  throw new AnswerSourceError({ code: 'connection_lost' })
}
