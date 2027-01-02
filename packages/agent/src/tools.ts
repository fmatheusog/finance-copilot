/**
 * The tools offered to the model and the validation of what it sends.
 *
 * None of them has a parameter for the store. It is not that the model is told not to
 * change it: there is no way to express it (ADR 0003).
 */
import {
  ComparisonRequestSchema,
  METRIC_IDS,
  MetricRequestSchema,
} from '@finance-copilot/contracts'
import { type Static, type TSchema, Type } from 'typebox'
import { Value } from 'typebox/value'
import type { ToolDescription } from './provider.ts'

/** Arguments of `finish`, the only way for the model to end an answer. */
export const FinishSchema = Type.Object(
  {
    outcome: Type.Enum(['answered', 'partly_answered', 'declined'], {
      description:
        'answered: the data answers the whole question. partly_answered: only part of it. declined: the question cannot be answered with these tools.',
    }),
    interpretation: Type.String({
      pattern: '\\S',
      maxLength: 400,
      description:
        'One sentence that says how the question was understood: metric, period and filters. Same rules as the answer.',
    }),
    answer: Type.String({
      pattern: '\\S',
      maxLength: 2000,
      description:
        'The answer in plain text, in the language of the question, with one to three short paragraphs separated by an empty line. Every number and date is a reference.',
    }),
    suggested_metrics: Type.Array(Type.Enum(METRIC_IDS), {
      maxItems: 3,
      description:
        'Metrics the visitor could ask about instead. Required when the outcome is declined or partly_answered; otherwise an empty list.',
    }),
  },
  { additionalProperties: false },
)
export type FinishArguments = Static<typeof FinishSchema>

export const TOOLS: readonly ToolDescription[] = [
  {
    name: 'query_metric',
    description:
      'Returns one metric of the store for a period, optionally grouped and filtered. Use it for questions about values, rankings and how a metric evolves over time.',
    parameters: MetricRequestSchema,
  },
  {
    name: 'compare_periods',
    description:
      'Returns one metric for two periods and the change between them, in total and for each segment. Use it for any question about a rise, a fall or a difference. Put the earlier period first.',
    parameters: ComparisonRequestSchema,
  },
  {
    name: 'finish',
    description: 'Ends the work with the final answer. Call it alone, after the queries.',
    parameters: FinishSchema,
  },
]

/** Valid arguments, or a message that lets the model correct them. */
export type Parsed<Arguments> = { ok: true; value: Arguments } | { ok: false; message: string }

/** Validates arguments from the model. Nothing it sends is used before this. */
export function parseArguments<Schema extends TSchema>(
  schema: Schema,
  input: unknown,
): Parsed<Static<Schema>> {
  if (Value.Check(schema, input)) return { ok: true, value: input }
  const details = Value.Errors(schema, input)
    .slice(0, 5)
    .map((error) => `${error.instancePath || 'arguments'}: ${error.message}`)
  return { ok: false, message: `Invalid arguments. ${details.join('; ')}` }
}
