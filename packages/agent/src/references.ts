/**
 * References to numbers (ADR 0010).
 *
 * The model never writes a number. It writes `[[r1.total]]`, and the application puts the
 * formatted value there. A number in an answer then comes from a query by construction, and
 * the page knows which one.
 */
import {
  type Change,
  type ComparisonResult,
  DATASET_START,
  formatChange,
  formatDay,
  formatPeriod,
  formatTimeSegment,
  formatValue,
  formatVolume,
  type Inline,
  type Language,
  type Measure,
  type MetricId,
  type MetricResult,
  TIME_GROUPS,
  type TimeGroup,
  TODAY,
} from '@finance-copilot/contracts'

/** Name of each reference and the text that will replace it. */
export type References = Map<string, string>

/** References that exist before any query, for answers about the dataset itself. */
export function datasetReferences(language: Language): References {
  return new Map([
    ['dataset.range', formatPeriod({ from: DATASET_START, to: TODAY }, language)],
    ['dataset.today', formatDay(TODAY, language)],
  ])
}

/** References for everything a query returned. `step` is the identifier, such as `r1`. */
export function resultReferences(
  step: string,
  result: MetricResult | ComparisonResult,
  language: Language,
): References {
  const references: References = new Map()
  const { metric, group_by } = result.request
  const timeGroup = TIME_GROUPS.find((group): group is TimeGroup => group === group_by)

  if (result.kind === 'metric') {
    references.set(`${step}.period`, formatPeriod(result.request.period, language))
    addMeasure(references, `${step}.total`, metric, result.total, language)
    for (const { key, measure } of result.segments) {
      // Names of months and days have digits, so they also need a reference.
      if (timeGroup) {
        references.set(
          `${step}.${key}.label`,
          formatTimeSegment(key, timeGroup, result.request.period, language),
        )
      }
      addMeasure(references, `${step}.${key}`, metric, measure, language)
    }
  } else {
    references.set(`${step}.first_period`, formatPeriod(result.request.first_period, language))
    references.set(`${step}.second_period`, formatPeriod(result.request.second_period, language))
    addChange(references, `${step}.total`, metric, result.total, language)
    for (const { key, change } of result.segments) {
      addChange(references, `${step}.${key}`, metric, change, language)
    }
  }
  return references
}

function addMeasure(
  references: References,
  name: string,
  metric: MetricId,
  measure: Measure,
  language: Language,
): void {
  references.set(name, formatValue(metric, measure.value, language))
  if (measure.volume !== null) {
    references.set(`${name}.volume`, formatVolume(metric, measure.volume, language))
  }
}

function addChange(
  references: References,
  name: string,
  metric: MetricId,
  change: Change,
  language: Language,
): void {
  addMeasure(references, `${name}.first`, metric, change.first, language)
  addMeasure(references, `${name}.second`, metric, change.second, language)
  references.set(`${name}.change`, formatChange(metric, change, language))
}

/** The text with its values, or the reasons why it cannot be shown. */
export type CheckedText = { ok: true; inlines: Inline[] } | { ok: false; problems: string[] }

/**
 * Replaces the references of a text and refuses any other digit.
 *
 * Digits are refused even when they come from the question. Otherwise "was revenue 5
 * million?" could get "yes, 5 million" past the check. Of the numbers written as words, only
 * years are detected. The others only appear when the answers of an evaluation are read.
 */
export function checkText(text: string, references: References): CheckedText {
  const inlines: Inline[] = []
  const problems: string[] = []
  let previous = ''

  // With a capturing group, `split` returns texts and references alternately.
  for (const [index, part] of text.split(/\[\[([^[\]]*)\]\]/).entries()) {
    const isReference = index % 2 === 1
    if (!isReference) {
      problems.push(...looseDigits(part))
      const year = part.match(YEAR_IN_WORDS)
      if (year) problems.push(`"${year[0]}" is a date in words. Use a reference instead.`)
      if (HIDDEN_OR_PICTURE.test(part)) {
        problems.push('There is an emoji or an invisible character. Use plain text only.')
      }
      if (part.includes('[[') || part.includes(']]')) {
        problems.push('There is an incomplete reference. Write it as [[name]].')
      }
      if (part) inlines.push({ type: 'text', text: part })
      if (/[.!?]\s/.test(part)) previous = ''
      continue
    }
    const name = part.trim()
    const value = references.get(name)
    if (value === undefined) {
      problems.push(`The reference [[${name}]] does not exist.`)
      continue
    }
    // "The category that sold the most was R$ 50.00 with R$ 50.00", in a live evaluation.
    if (name === previous) {
      problems.push(
        `[[${name}]] is twice in a row in a sentence. It is a value: to name the segment, write its name as in "names", without brackets.`,
      )
    }
    previous = name
    const step = name.startsWith('dataset.') ? null : (name.split('.')[0] ?? null)
    inlines.push({ type: 'value', text: value, reference: name, step })
  }
  return problems.length ? { ok: false, problems } : { ok: true, inlines }
}

/**
 * Characters that could show a number without having a digit.
 *
 * Some emoji are numbers, such as "💯". Invisible characters can change the direction of the
 * text, and the value next to them would appear with its digits reversed.
 */
const HIDDEN_OR_PICTURE = /\p{Extended_Pictographic}|(?![\n\r\t])[\p{Cc}\p{Cf}]/u

/** The years of the dataset in words, which the model tried as a way around the rule. */
const YEAR_IN_WORDS = /\b(two thousand|twenty[ -]twenty|dois mil)\b/i

/**
 * Finds words with digits. `\p{N}` covers digits of every alphabet and characters such as
 * "½", which `\d` would let through. NFKC separates the ones that are joined to a letter in
 * a single character, such as "㏠".
 */
function looseDigits(text: string): string[] {
  const words = text.normalize('NFKC').match(/\S*\p{N}\S*/gu) ?? []
  return words.map((word) => `"${word}" has a digit. Use a reference instead.`)
}
