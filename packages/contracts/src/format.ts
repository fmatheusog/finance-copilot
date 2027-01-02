/**
 * How values are written for people.
 *
 * The agent uses these functions to fill in the numbers of an answer, and the web app uses
 * them in charts and tables. Sharing them guarantees that the same value is never written
 * in two ways on the same screen.
 */
import { SEGMENT_LABELS } from './labels.ts'
import {
  type Change,
  type Language,
  type LocalizedText,
  METRICS,
  type MetricId,
  type Period,
  type TimeGroup,
} from './metrics.ts'

const LOCALES: Record<Language, string> = { en: 'en-US', pt: 'pt-BR' }

const NO_DATA: LocalizedText = { en: 'no data', pt: 'sem dados' }

/**
 * Writes the value of a metric. Rounding happens here and nowhere else: two decimals for
 * money and one for percentages. `Intl` rounds halves away from zero, as the
 * requirements ask.
 */
export function formatValue(metric: MetricId, value: number | null, language: Language): string {
  if (value === null) return NO_DATA[language]
  return METRICS[metric].unit === 'money'
    ? new Intl.NumberFormat(LOCALES[language], { style: 'currency', currency: 'BRL' }).format(
        value / 100,
      )
    : formatPercent(value, language)
}

/** Writes a fraction as a percentage: 0.125 becomes 12.5%. */
function formatPercent(fraction: number, language: Language): string {
  return new Intl.NumberFormat(LOCALES[language], {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(fraction)
}

/** Writes a count, such as the number of orders behind an average. */
export function formatCount(count: number, language: Language): string {
  return new Intl.NumberFormat(LOCALES[language]).format(count)
}

/**
 * Writes a change with its direction, such as "a decrease of R$1,200.00 (12.0%)".
 *
 * The direction is part of the text on purpose. If the model only received the size of the
 * change, it could write "rose" next to a fall. It is a noun in both languages because that
 * fits in more sentences, as the first live answers showed.
 */
export function formatChange(metric: MetricId, change: Change, language: Language): string {
  const { difference, relative_change } = change
  if (difference === null) return NO_DATA[language]

  const size = Math.abs(difference)
  const amount =
    METRICS[metric].unit === 'money'
      ? formatValue(metric, size, language)
      : formatPoints(size, language)
  // Compared after rounding, so that a tiny change does not appear as "up R$0.00".
  const nothing =
    METRICS[metric].unit === 'money' ? formatValue(metric, 0, language) : formatPoints(0, language)
  if (amount === nothing) return { en: 'no change', pt: 'sem variação' }[language]

  const percent =
    relative_change === null ? '' : ` (${formatPercent(Math.abs(relative_change), language)})`
  const direction =
    difference > 0
      ? { en: 'an increase of', pt: 'alta de' }
      : { en: 'a decrease of', pt: 'queda de' }
  return `${direction[language]} ${amount}${percent}`
}

/** Writes the difference between two rates, which is measured in percentage points. */
function formatPoints(fraction: number, language: Language): string {
  const points = new Intl.NumberFormat(LOCALES[language], {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(fraction * 100)
  return `${points} ${{ en: 'percentage points', pt: 'pontos percentuais' }[language]}`
}

/**
 * Writes a period in the shortest clear way: "2026", "March 2026" or
 * "March 1 – 15, 2026".
 */
export function formatPeriod({ from, to }: Period, language: Language): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4)
  if (sameYear && from.endsWith('-01-01') && to.endsWith('-12-31')) return from.slice(0, 4)
  if (isWholeMonth(from, to)) return formatDate(from, language, { month: 'long', year: 'numeric' })
  return new Intl.DateTimeFormat(LOCALES[language], {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).formatRange(new Date(from), new Date(to))
}

/** True when the period is exactly one calendar month. */
function isWholeMonth(from: string, to: string): boolean {
  const nextDay = new Date(to)
  nextDay.setUTCDate(nextDay.getUTCDate() + 1)
  return from.endsWith('-01') && from.slice(0, 7) === to.slice(0, 7) && nextDay.getUTCDate() === 1
}

/** Writes the name of a payment method, a sales channel or a category. */
export function formatSegment(key: string, language: Language): string {
  return SEGMENT_LABELS[key as keyof typeof SEGMENT_LABELS]?.[language] ?? key
}

/**
 * Writes the dates that a day, week or month of a result really covers.
 *
 * The first and the last ones can be cut by the period of the question. Calling the sales
 * of half a month "March 2026" would make the next month look like a rise.
 */
export function formatTimeSegment(
  key: string,
  group: TimeGroup,
  period: Period,
  language: Language,
): string {
  const last = new Date(key)
  if (group === 'week') last.setUTCDate(last.getUTCDate() + 6)
  // Day zero of the next month is the last day of this one.
  if (group === 'month') last.setUTCMonth(last.getUTCMonth() + 1, 0)
  const lastDay = last.toISOString().slice(0, 10)
  // Dates in this format are in order when compared as text.
  const startsBefore = key < period.from
  const endsAfter = lastDay > period.to
  return formatPeriod(
    { from: startsBefore ? period.from : key, to: endsAfter ? period.to : lastDay },
    language,
  )
}

/** Writes one date in a short way, such as "Apr 1, 2026". */
export function formatDay(day: string, language: Language): string {
  return formatDate(day, language, { dateStyle: 'medium' })
}

/** Dates have no time, so they are read and written in UTC to stay on the same day. */
function formatDate(day: string, language: Language, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LOCALES[language], { ...options, timeZone: 'UTC' }).format(
    new Date(day),
  )
}
