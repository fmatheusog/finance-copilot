import {
  formatSegment,
  formatTimeSegment,
  type Language,
  type MetricResult,
  TIME_GROUPS,
} from '@finance-copilot/contracts'
import { startSentence } from './sentence.ts'

/**
 * Writes the name of a segment of a result: a category, or the days that a week or a month
 * really covers inside the period of the question.
 */
export function nameSegment(
  { request }: Pick<MetricResult, 'request'>,
  key: string,
  language: Language,
): string {
  const timeGroup = TIME_GROUPS.find((group) => group === request.group_by)
  return timeGroup
    ? startSentence(formatTimeSegment(key, timeGroup, request.period, language))
    : formatSegment(key, language)
}
