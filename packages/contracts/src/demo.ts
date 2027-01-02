/**
 * Files of the public demo, which has no API (ADR 0007).
 *
 * - `demo/index.json` follows `DemoIndexSchema`.
 * - `demo/answers/<sample id>.json` follows `DemoAnswerSchema`.
 *
 * The evaluation writes them and the web app reads them.
 */
import { type Static, Type } from 'typebox'
import { SampleSchema, StatusSchema } from './api.ts'
import { AnswerEventSchema } from './events.ts'

/** What the API would say in `/status` and `/samples`, for all stores together. */
export const DemoIndexSchema = Type.Object({
  ...StatusSchema.properties,
  samples: Type.Array(SampleSchema),
})
export type DemoIndex = Static<typeof DemoIndexSchema>

/** The events of one answer, in order. */
export const DemoAnswerSchema = Type.Object({ events: Type.Array(AnswerEventSchema) })
export type DemoAnswer = Static<typeof DemoAnswerSchema>
