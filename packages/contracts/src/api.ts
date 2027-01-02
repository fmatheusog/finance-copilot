/**
 * HTTP interface between the web app and the API, besides the events of an answer.
 *
 * | Request | Answer |
 * |---|---|
 * | `GET /api/v1/health` | 200 when the API and its database work |
 * | `GET /api/v1/status` | `StatusSchema` |
 * | `POST /api/v1/session` with `SessionSchema` | 204, and a cookie that keeps the store |
 * | `GET /api/v1/samples` | List of `SampleSchema` of the store in the session |
 * | `POST /api/v1/questions` with `QuestionSchema` | Stream of events |
 * | `POST /api/v1/samples/:id/answers` | Stream of events, from a recording |
 *
 * A stream uses the format of server-sent events: each event is a line `data: <JSON>`
 * followed by an empty line. Any error found before the stream starts is a normal HTTP
 * answer with `ApiErrorSchema`.
 */
import { type Static, Type } from 'typebox'
import { LANGUAGES } from './metrics.ts'
import { StoreIdSchema, StoreSchema } from './stores.ts'

/** What the page needs to know before anything is asked. */
export const StatusSchema = Type.Object({
  stores: Type.Array(StoreSchema),
  /** Model that answers free questions, or null when only the samples are available. */
  live_model: Type.Union([Type.String(), Type.Null()]),
})
export type Status = Static<typeof StatusSchema>

export const SessionSchema = Type.Object({ store: StoreIdSchema }, { additionalProperties: false })

/** A question of the evaluation set with a recorded answer. */
export const SampleSchema = Type.Object({
  id: Type.String(),
  store: StoreIdSchema,
  language: Type.Enum(LANGUAGES),
  question: Type.String(),
})
export type Sample = Static<typeof SampleSchema>

export const ApiErrorSchema = Type.Object({
  error: Type.Object({
    code: Type.Enum([
      'invalid_request',
      'no_session',
      'not_found',
      // Another answer is still in progress. Unlike `rate_limited`, it ends by itself soon.
      'busy',
      'rate_limited',
      'live_unavailable',
      'internal',
    ]),
    /** Text for developers. The page writes its own message, in the right language. */
    message: Type.String(),
    /** Seconds to wait, when the code is `rate_limited`. */
    retry_after: Type.Optional(Type.Number()),
  }),
})
export type ApiError = Static<typeof ApiErrorSchema>
