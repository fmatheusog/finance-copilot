import {
  formatPeriod,
  GROUPING_LABELS,
  type Language,
  METRICS,
  type StepRequest,
} from '@finance-copilot/contracts'
import { segmentInSentence, startSentence } from './sentence.ts'
import { TEXTS } from './texts.ts'

/**
 * Says in words what a query asks for, such as "Gross revenue" and "March 2026, by payment
 * method, only Pix". The visitor sees what the model chose without reading SQL.
 */
export function describeRequest(
  request: StepRequest,
  language: Language,
): { metric: string; details: string } {
  const texts = TEXTS[language].step
  const { metric, group_by, filters } = request.arguments
  const period =
    request.tool === 'query_metric'
      ? formatPeriod(request.arguments.period, language)
      : texts.compared(
          formatPeriod(request.arguments.first_period, language),
          formatPeriod(request.arguments.second_period, language),
        )
  const details = [
    period,
    ...(group_by ? [texts.by(GROUPING_LABELS[group_by][language].toLowerCase())] : []),
    ...Object.values(filters ?? {}).map((value) => texts.only(segmentInSentence(value, language))),
  ]
  return { metric: METRICS[metric].name[language], details: startSentence(details.join(', ')) }
}
