/**
 * What happens while a question is answered, in the order it happens.
 *
 * The API sends these events to the browser one by one, and the public demo reads the same
 * events from a file (ADR 0007). They always start with `started` and end with `done` or
 * `error`, so a connection that is cut is never mistaken for a complete answer.
 */
import { type Static, Type } from 'typebox'
import {
  ComparisonRequestSchema,
  ComparisonResultSchema,
  LANGUAGES,
  METRIC_IDS,
  MetricRequestSchema,
  MetricResultSchema,
} from './metrics.ts'
import { StoreIdSchema } from './stores.ts'

/** Longest question accepted, in characters. */
export const MAX_QUESTION_LENGTH = 500

/** Body of a question. The store is not here: it comes from the session (ADR 0009). */
export const QuestionSchema = Type.Object(
  {
    question: Type.String({
      maxLength: MAX_QUESTION_LENGTH,
      // Something besides spaces, and never the NUL character. PostgreSQL cannot store it, so
      // the question would be answered without leaving an audit entry.
      pattern: '^[^\\u0000]*[^\\s\\u0000][^\\u0000]*$',
    }),
    language: Type.Enum(LANGUAGES),
  },
  { additionalProperties: false },
)
export type Question = Static<typeof QuestionSchema>

/**
 * A piece of the answer. A `value` was written by the application, from the result of the
 * step in `step`, and the page links it to that query (ADR 0010). When `step` is null, the
 * value is a fact about the dataset, such as the dates it covers.
 */
export const InlineSchema = Type.Union([
  Type.Object({ type: Type.Literal('text'), text: Type.String() }),
  Type.Object({
    type: Type.Literal('value'),
    text: Type.String(),
    reference: Type.String(),
    step: Type.Union([Type.String(), Type.Null()]),
  }),
])
export type Inline = Static<typeof InlineSchema>

/** A query the model asked for. The identifier is `r1`, `r2` and so on. */
const StepRequestSchema = Type.Union([
  Type.Object({ tool: Type.Literal('query_metric'), arguments: MetricRequestSchema }),
  Type.Object({ tool: Type.Literal('compare_periods'), arguments: ComparisonRequestSchema }),
])
export type StepRequest = Static<typeof StepRequestSchema>

export const AnswerEventSchema = Type.Union([
  Type.Object({
    type: Type.Literal('started'),
    question_id: Type.String(),
    store: StoreIdSchema,
    question: Type.String(),
    language: Type.Enum(LANGUAGES),
    model: Type.String(),
    /** Date of the recording, or null when the model is answering now. */
    recorded_on: Type.Union([Type.String(), Type.Null()]),
  }),
  /** A valid query is about to run. */
  Type.Object({
    type: Type.Literal('step_started'),
    step: Type.String(),
    request: StepRequestSchema,
  }),
  Type.Object({
    type: Type.Literal('step_finished'),
    step: Type.String(),
    result: Type.Union([MetricResultSchema, ComparisonResultSchema]),
  }),
  /**
   * The step gave no data. `refused` means that the request was not valid and never
   * reached the database; the model usually corrects it in the next step.
   */
  Type.Object({
    type: Type.Literal('step_failed'),
    step: Type.String(),
    reason: Type.Enum(['refused', 'timeout']),
    message: Type.String(),
  }),
  /** The final text, sent only after its numbers were checked. */
  Type.Object({
    type: Type.Literal('answer'),
    outcome: Type.Enum(['answered', 'partly_answered', 'declined']),
    /** How the question was understood, such as the period chosen for "recently". */
    interpretation: Type.Array(InlineSchema),
    paragraphs: Type.Array(Type.Array(InlineSchema)),
    /** What the visitor can ask instead, when something was declined. */
    suggested_metrics: Type.Array(Type.Enum(METRIC_IDS)),
  }),
  /** There is no text, and the page shows only the data of the steps. */
  Type.Object({
    type: Type.Literal('no_answer'),
    /** `invalid_response`: the model kept ending in a way that the agent cannot use. */
    reason: Type.Enum(['number_check_failed', 'step_limit', 'invalid_response']),
  }),
  Type.Object({ type: Type.Literal('done') }),
  Type.Object({
    type: Type.Literal('error'),
    code: Type.Enum(['quota_exhausted', 'model_unavailable', 'internal']),
  }),
])
export type AnswerEvent = Static<typeof AnswerEventSchema>
