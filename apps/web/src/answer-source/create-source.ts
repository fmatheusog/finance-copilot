import type { AnswerSource } from './answer-source.ts'
import { apiSource } from './api-source.ts'
import { createRecordedSource } from './recorded-source.ts'

/**
 * Picks the source of this build: recorded files for `vite build --mode demo`, and the API
 * for everything else. The mode is a constant in the build, so the other one is left out.
 */
export function createAnswerSource(): AnswerSource {
  return import.meta.env.MODE === 'demo'
    ? createRecordedSource({ folder: `${import.meta.env.BASE_URL}demo/`, delay: 600 })
    : apiSource
}
