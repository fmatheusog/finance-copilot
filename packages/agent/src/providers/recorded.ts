/**
 * Recorded answers of a real model (ADR 0007).
 *
 * A recording has what the model said, and not what the visitor saw. When it is played, the
 * agent, the catalog and the database work again. If any of them changes the result, the
 * answer on screen changes too, and CI notices.
 */
import { LANGUAGES, StoreIdSchema } from '@finance-copilot/contracts'
import { type Static, Type } from 'typebox'
import { Value } from 'typebox/value'
import type { ModelProvider } from '../provider.ts'

const ModelTurnSchema = Type.Object(
  {
    toolCalls: Type.Array(
      Type.Object(
        { id: Type.String(), name: Type.String(), arguments: Type.Unknown() },
        { additionalProperties: false },
      ),
    ),
    usage: Type.Object(
      { inputTokens: Type.Number(), outputTokens: Type.Number() },
      { additionalProperties: false },
    ),
  },
  { additionalProperties: false },
)

/**
 * The complete format of a recording. These files are public, so any other field is refused.
 * Headers, keys and the internal content of the provider have no place to be written.
 */
export const RecordingSchema = Type.Object(
  {
    id: Type.String({ pattern: '^[a-z0-9-]+$' }),
    store: StoreIdSchema,
    language: Type.Enum(LANGUAGES),
    question: Type.String(),
    model: Type.String(),
    /** Day of the live run, as `YYYY-MM-DD`. */
    recorded_on: Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' }),
    /** Live report with the score of this answer, such as `4f1c0a9b2d3e/run-1`. */
    report: Type.String(),
    /** Wrong answers are kept to test the code around the model, and never offered. */
    passed: Type.Boolean(),
    turns: Type.Array(ModelTurnSchema, { minItems: 1 }),
  },
  { additionalProperties: false },
)
export type Recording = Static<typeof RecordingSchema>

/** Checks a file that was read from disk. Fails with the place of the problem. */
export function parseRecording(content: unknown): Recording {
  if (Value.Check(RecordingSchema, content)) return content
  const [error] = Value.Errors(RecordingSchema, content)
  throw new Error(`Invalid recording: ${error?.instancePath || 'root'} ${error?.message}`)
}

/** Plays a recording in place of a model. Creates a new provider for each answer. */
export function createRecordedProvider(recording: Recording): ModelProvider {
  let position = 0
  return {
    model: recording.model,
    async next() {
      const turn = recording.turns[position++]
      // The agent asked for more than the model said at the time, so the code no longer
      // behaves as it did in the recording. Inventing a turn here would hide that.
      if (!turn) throw new Error(`The recording ${recording.id} ended before the answer did`)
      return { ...turn, payload: null }
    },
  }
}
