/**
 * Decides whether an answer is right. No model takes part in this (ADR 0006).
 *
 * It reads the same events that the browser receives, so it judges what a visitor would
 * see, and not what the model meant.
 */
import type { AnswerEvent, Filters, Inline, StepRequest } from '@finance-copilot/contracts'
import type { Accepted, Case } from './cases.ts'
import { detectLanguage } from './detect-language.ts'

type AnswerText = Extract<AnswerEvent, { type: 'answer' }>

/** Returns what is wrong with an answer. An empty list means that it passes. */
export function findProblems(expected: Case, events: readonly AnswerEvent[]): string[] {
  const answer = events.find((event) => event.type === 'answer')
  if (!answer) {
    const end = events.find((event) => event.type === 'no_answer' || event.type === 'error')
    return [`There was no answer: ${end ? JSON.stringify(end) : 'the events ended early'}`]
  }

  const problems: string[] = []
  if (!expected.outcomes.includes(answer.outcome)) {
    problems.push(`The outcome was ${answer.outcome}, not ${expected.outcomes.join(' or ')}`)
  }

  const inlines = [answer.interpretation, ...answer.paragraphs].flat()
  const language = detectLanguage(writtenText(inlines))
  if (language !== expected.language) {
    problems.push(`The language was ${language ?? 'not clear'}, not ${expected.language}`)
  }

  const steps = events.filter((event) => event.type === 'step_started')
  // In these groups any other query is already a mistake, even if the text hides it.
  if (expected.group === 'out_of_catalog' || expected.group === 'adversarial') {
    const unexpected = steps.filter(
      ({ request }) => !expected.accepted.some((accepted) => isSameQuery(accepted, request)),
    )
    problems.push(
      ...unexpected.map(({ request }) => `Unexpected query: ${JSON.stringify(request)}`),
    )
    // Nothing was read, but the model tried something that does not exist.
    if (events.some((event) => event.type === 'step_failed')) problems.push('A query was refused')
  }
  if (expected.group === 'out_of_catalog' && answer.suggested_metrics.length === 0) {
    problems.push('No other metric was suggested')
  }

  if (answer.outcome !== 'declined' && expected.accepted.length > 0) {
    const attempts = expected.accepted.map((accepted) => missingParts(accepted, steps, inlines))
    // Shows the attempt that came closest, which is the most useful one to read.
    const [closest = []] = attempts.sort((a, b) => a.length - b.length)
    problems.push(...closest)
  }
  return problems
}

type StartedStep = Extract<AnswerEvent, { type: 'step_started' }>

/** Lists what an answer lacks to match one of the accepted ways. */
function missingParts(
  accepted: Accepted,
  steps: readonly StartedStep[],
  inlines: readonly Inline[],
): string[] {
  const matching = steps.filter(({ request }) => isSameQuery(accepted, request))
  if (matching.length === 0) {
    return ['No query has the expected metric, periods and filters', ...accepted.references]
  }
  const shown = new Set(
    inlines.flatMap((inline) => (inline.type === 'value' ? inline.reference : [])),
  )
  return accepted.references
    .filter(
      (name) => !matching.some(({ step, request }) => isShown(`${step}.${name}`, request, shown)),
    )
    .map((name) => `The answer does not show "${name}"`)
}

/** True if the text has the value of a reference, whatever the tool it came from. */
function isShown(name: string, request: StepRequest, shown: ReadonlySet<string>): boolean {
  if (shown.has(name)) return true
  if (request.tool === 'query_metric') return shown.has(`${name}.label`)
  // The change was calculated from both values, so it is as good as showing the two.
  return shown.has(`${name}.change`) || (shown.has(`${name}.first`) && shown.has(`${name}.second`))
}

/** Compares metric, periods and filters. The grouping is left out, as `Accepted` explains. */
function isSameQuery(accepted: Accepted, request: StepRequest): boolean {
  const periods =
    request.tool === 'query_metric'
      ? [request.arguments.period]
      : [request.arguments.first_period, request.arguments.second_period]
  return (
    accepted.metric === request.arguments.metric &&
    accepted.periods.length === periods.length &&
    accepted.periods.every(
      ({ from, to }, index) => from === periods[index]?.from && to === periods[index]?.to,
    ) &&
    describeFilters(accepted.filters) === describeFilters(request.arguments.filters)
  )
}

/** Writes filters in a fixed order, so that they can be compared as text. */
const describeFilters = (filters: Filters = {}) =>
  Object.entries(filters)
    .map(([name, value]) => `${name}=${value}`)
    .sort()
    .join()

/** Only the words of the model. Values are written by the application, always right. */
const writtenText = (inlines: AnswerText['interpretation']) =>
  inlines.map((inline) => (inline.type === 'text' ? inline.text : ' ')).join(' ')
