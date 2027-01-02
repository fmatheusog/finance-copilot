/** The same values of the chart, in a table. It is the complete version for everyone. */
import {
  type Change,
  type ComparisonResult,
  formatChange,
  formatPeriod,
  formatSegment,
  formatValue,
  GROUPING_LABELS,
  type Measure,
  type MetricId,
  type MetricResult,
} from '@finance-copilot/contracts'
import type { ReactNode } from 'react'
import { useTexts } from '../i18n/language.tsx'
import { nameSegment } from '../i18n/name-segment.ts'
import { startSentence } from '../i18n/sentence.ts'
import { useVolume } from '../i18n/volume.ts'

interface ResultTableProps<Result = MetricResult | ComparisonResult> {
  result: Result
  /** Key of the row that the visitor opened from the text. */
  opened: string | null
}

export function ResultTable({ result, opened }: ResultTableProps) {
  return (
    <table className="w-full text-note tabular-nums font-stretch-condensed @md:text-ui">
      {result.kind === 'metric' ? (
        <MetricRows result={result} opened={opened} />
      ) : (
        <ComparisonRows result={result} opened={opened} />
      )}
    </table>
  )
}

/** One value for each segment. */
function MetricRows({ result, opened }: ResultTableProps<MetricResult>) {
  const { texts, language } = useTexts()
  const { metric, group_by } = result.request
  const row = (key: string, name: string, measure: Measure) => (
    <tr key={key} className="align-top odd:bg-bar">
      <th scope="row" className="p-2 text-left font-bold">
        <Name opened={key === opened}>{name}</Name>
      </th>
      <td className="p-2 text-right">
        <Value metric={metric} measure={measure} />
      </td>
    </tr>
  )
  return (
    <>
      <thead>
        <tr className="align-bottom">
          {/* Without groups, the only row is the total, and its name needs no title. */}
          {group_by ? <HeadCell>{GROUPING_LABELS[group_by][language]}</HeadCell> : <td />}
          <HeadCell className="text-right">{texts.result.value}</HeadCell>
        </tr>
      </thead>
      <tbody>
        {result.segments.map(({ key, measure }) =>
          row(key, nameSegment(result, key, language), measure),
        )}
      </tbody>
      <tfoot className="border-t border-control font-bold">
        {row('total', texts.result.total, result.total)}
      </tfoot>
    </>
  )
}

/**
 * Two values and the change for each segment.
 *
 * Four columns do not fit in a phone. There, the name and the change have their own lines,
 * above and below the two values. The markup has both forms and only one is displayed, which is
 * also the only one that a screen reader finds. Changing the `display` of rows and cells
 * instead would make some browsers forget that this is a table.
 */
function ComparisonRows({ result, opened }: ResultTableProps<ComparisonResult>) {
  const { texts, language } = useTexts()
  const { metric, group_by, first_period, second_period } = result.request
  const rows = (key: string, name: string, change: Change) => {
    const label = <Name opened={key === opened}>{name}</Name>
    const text = formatChange(metric, change, language)
    return (
      <>
        <tr className={ONLY_NARROW}>
          <th scope="rowgroup" colSpan={2} className="px-2 pt-2 text-left font-bold">
            {label}
          </th>
        </tr>
        <tr className="align-top">
          <th scope="row" className={`p-2 text-left font-bold ${ONLY_WIDE}`}>
            {label}
          </th>
          {[change.first, change.second].map((measure, position) => (
            <td
              key={position === 0 ? 'first' : 'second'}
              className="px-2 py-1 @md:py-2 @md:text-right"
            >
              <Value metric={metric} measure={measure} />
            </td>
          ))}
          <td className={`p-2 text-right ${ONLY_WIDE}`}>{text}</td>
        </tr>
        <tr className={ONLY_NARROW}>
          <td colSpan={2} className="px-2 pb-2">
            {texts.result.change}: {text}
          </td>
        </tr>
      </>
    )
  }
  return (
    <>
      <thead>
        <tr className="align-bottom">
          {group_by ? (
            <HeadCell className={ONLY_WIDE}>{GROUPING_LABELS[group_by][language]}</HeadCell>
          ) : (
            <td className={ONLY_WIDE} />
          )}
          <HeadCell className="@md:text-right">
            {startSentence(formatPeriod(first_period, language))}
          </HeadCell>
          <HeadCell className="@md:text-right">
            {startSentence(formatPeriod(second_period, language))}
          </HeadCell>
          <HeadCell className={`text-right ${ONLY_WIDE}`}>{texts.result.change}</HeadCell>
        </tr>
      </thead>
      {/* One group for each segment, so that its lines belong together. */}
      {result.segments.map(({ key, change }) => (
        <tbody key={key} className="nth-of-type-[odd]:bg-bar">
          {rows(key, formatSegment(key, language), change)}
        </tbody>
      ))}
      <tfoot className="border-t border-control font-bold">
        {rows('total', texts.result.total, result.total)}
      </tfoot>
    </>
  )
}

/** The width is the one of the result, and not of the window, which can have two columns. */
const ONLY_NARROW = '@md:hidden'
const ONLY_WIDE = 'hidden @md:table-cell'

function HeadCell({ className = '', children }: { className?: string; children: string }) {
  return (
    <th scope="col" className={`p-2 text-left font-medium text-ink-soft ${className}`}>
      {children}
    </th>
  )
}

function Name({ opened, children }: { opened: boolean; children: ReactNode }) {
  return <span className={opened ? 'highlight' : ''}>{children}</span>
}

/** A value and, for a ratio, how much is behind it. */
function Value({ metric, measure }: { metric: MetricId; measure: Measure }) {
  const { language } = useTexts()
  const volume = useVolume()
  return (
    <>
      <span className="whitespace-nowrap">{formatValue(metric, measure.value, language)}</span>
      <span className="block text-ink-soft text-pretty">{volume(metric, measure)}</span>
    </>
  )
}
