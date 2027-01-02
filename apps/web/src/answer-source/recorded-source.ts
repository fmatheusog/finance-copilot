/**
 * Answers from recorded files, for the public demo (ADR 0007).
 *
 * - `demo/index.json` has the status and the list of samples.
 * - `demo/answers/<sample-id>.json` has the events of one answer.
 */
import { SampleSchema, StatusSchema, type StoreId } from '@finance-copilot/contracts'
import { type Static, type TSchema, Type } from 'typebox'
import { type AnswerSource, AnswerSourceError } from './answer-source.ts'
import { completeAnswer, validate } from './validate.ts'

const IndexSchema = Type.Object({
  ...StatusSchema.properties,
  samples: Type.Array(SampleSchema),
})

/** The events are checked one by one while they are played, like the ones of the API. */
const RecordingSchema = Type.Object({ events: Type.Array(Type.Unknown()) })

interface RecordedSourceOptions {
  /** Address of the folder `demo`, with a slash at the end. */
  folder: string
  /**
   * Time between two events. A recording has no durations, and without a pause the steps
   * would appear all at once, hiding how the answer is built.
   */
  delay: number
}

export function createRecordedSource({ folder, delay }: RecordedSourceOptions): AnswerSource {
  let store: StoreId | null = null
  // The file is read once, by the first call that needs it.
  let index: Promise<Static<typeof IndexSchema>> | null = null
  const readIndex = () => {
    index ??= readFile(`${folder}index.json`, IndexSchema).catch((error: unknown) => {
      // A failure is not kept, so that "try again" really tries again.
      index = null
      throw error
    })
    return index
  }

  return {
    kind: 'recorded',

    async status() {
      const { stores, live_model } = await readIndex()
      return { stores, live_model }
    },

    async selectStore(selected) {
      store = selected
    },

    async samples() {
      const { samples } = await readIndex()
      return samples.filter((sample) => sample.store === store)
    },

    // The page does not offer free questions in the demo.
    async *ask() {
      yield* []
      throw new AnswerSourceError({ code: 'live_unavailable' })
    },

    async *askSample(id, signal) {
      const file = `${folder}answers/${encodeURIComponent(id)}.json`
      const { events } = await readFile(file, RecordingSchema, signal)
      for await (const event of completeAnswer(events)) {
        await wait(delay, signal)
        yield event
      }
    },
  }
}

/**
 * Reads a file of the demo. Static servers answer a missing file with an error or with a
 * page, and both mean that the recording is not there.
 */
async function readFile<Schema extends TSchema>(
  url: string,
  schema: Schema,
  signal?: AbortSignal,
): Promise<Static<Schema>> {
  let response: Response
  try {
    response = await fetch(url, signal ? { signal } : {})
  } catch (cause) {
    throw new AnswerSourceError({ code: 'connection_lost' }, { cause })
  }
  const isJson = response.headers.get('Content-Type')?.includes('json')
  if (!response.ok || !isJson) throw new AnswerSourceError({ code: 'recordings_missing' })
  const content: unknown = await response.json().catch(() => null)
  return validate(schema, content)
}

/** Waits, or stops waiting with an error when the visitor leaves the answer. */
async function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, milliseconds)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason)
      },
      { once: true },
    )
  })
}
