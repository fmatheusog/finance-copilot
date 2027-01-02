/**
 * The result of one query, as a page of the working paper: its code, its main value and three
 * ways to look at it. The table has the same values as the chart (Q7), and the query shows
 * where they came from (F3).
 */
import {
  type Change,
  type ComparisonResult,
  formatChange,
  formatPeriod,
  formatSegment,
  formatValue,
  METRICS,
  type MetricId,
  type MetricResult,
  TIME_GROUPS,
} from '@finance-copilot/contracts'
import type { Step } from '../answer/answer-state.ts'
import { type LinkedValue, openedPart } from '../answer/opened-value.ts'
import { describeRequest } from '../i18n/describe-request.ts'
import { useTexts } from '../i18n/language.tsx'
import { nameSegment } from '../i18n/name-segment.ts'
import { startSentence } from '../i18n/sentence.ts'
import { useVolume } from '../i18n/volume.ts'
import { BarChart } from './bar-chart.tsx'
import { Evidence } from './evidence.tsx'
import { LineChart } from './line-chart.tsx'
import { ResultTable } from './result-table.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs.tsx'

export type ResultView = 'chart' | 'table' | 'query'

/** A query with a result to show. */
type FinishedStep = Step & {
  request: NonNullable<Step['request']>
  result: NonNullable<Step['result']>
}

export function isFinished(step: Step): step is FinishedStep {
  return step.request !== null && step.result !== null
}

interface ResultProps {
  step: FinishedStep
  /** Null until the visitor chooses one. */
  view: ResultView | null
  onViewChange: (view: ResultView) => void
  /** The number selected in the text, which may be from another result. */
  opened: LinkedValue | null
  onBack: () => void
}

/** Where a number in the text leads to. */
export const resultId = (step: string) => `result-${step}`

export function Result({ step, view, onViewChange, opened, onBack }: ResultProps) {
  const { texts, language } = useTexts()
  const { result, request, id } = step
  const { metric, details } = describeRequest(request, language)
  const part = openedPart(opened, id)
  // One single value is not a chart.
  const hasChart = result.kind === 'comparison' || result.segments.length > 0
  return (
    <section aria-labelledby={resultId(id)} className="border-t-2 border-ink pt-4">
      <h3
        id={resultId(id)}
        tabIndex={-1}
        // The margin below leaves room for the query when a number of the text brings the title
        // into view. On a phone, the title alone would appear at the bottom of the screen.
        className="grid scroll-mt-6 scroll-mb-[75svh] grid-cols-[auto_1fr] gap-x-3 outline-none"
      >
        <span className="font-mono text-lead font-bold">{id}</span>{' '}
        <span className="text-lead font-bold">{metric}</span>{' '}
        <span className="col-start-2 text-ui font-normal text-ink-soft">{details}</span>
      </h3>
      <MainValue result={result} highlighted={part === 'total'} />
      <Tabs
        value={view ?? (hasChart ? 'chart' : 'table')}
        onValueChange={(value) => onViewChange(value as ResultView)}
        className="mt-3"
      >
        <TabsList aria-label={texts.result.views}>
          {hasChart ? <TabsTrigger value="chart">{texts.result.chart}</TabsTrigger> : null}
          <TabsTrigger value="table">{texts.result.table}</TabsTrigger>
          <TabsTrigger value="query">{texts.result.query}</TabsTrigger>
        </TabsList>
        {hasChart ? (
          <TabsContent value="chart">
            <ResultChart result={result} opened={part} />
          </TabsContent>
        ) : null}
        <TabsContent value="table">
          <ResultTable result={result} opened={part} />
        </TabsContent>
        <TabsContent value="query">
          <Evidence result={result} opened={part ? opened : null} onBack={onBack} />
        </TabsContent>
      </Tabs>
    </section>
  )
}

/** The value for the whole period, or how it changed between two periods. */
function MainValue({
  result,
  highlighted,
}: {
  result: MetricResult | ComparisonResult
  highlighted: boolean
}) {
  const { texts, language } = useTexts()
  const volume = useVolume()
  const { metric } = result.request
  const note =
    result.kind === 'metric'
      ? volume(metric, result.total)
      : texts.result.from(
          formatValue(metric, result.total.first.value, language),
          formatValue(metric, result.total.second.value, language),
        )
  return (
    <div className="mt-3">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <strong
          className={`text-title font-stretch-condensed first-letter:uppercase ${highlighted ? 'highlight' : ''}`}
        >
          {result.kind === 'metric'
            ? formatValue(metric, result.total.value, language)
            : formatChange(metric, result.total, language)}
        </strong>
        <span className="text-ink-soft">{note}</span>
      </p>
      {/* A rate does not grow with the number of days, so the warning is only for sums. */}
      {result.kind === 'comparison' && !result.same_length && METRICS[metric].additive ? (
        <p className="mt-1 text-note text-pretty">{texts.result.differentLengths}</p>
      ) : null}
    </div>
  )
}

interface ResultChartProps {
  result: MetricResult | ComparisonResult
  opened: string | null
}

/** Picks the form that fits the result: a line for time, and bars for everything else. */
function ResultChart({ result, opened }: ResultChartProps) {
  if (result.kind === 'comparison') return <ComparisonChart result={result} opened={opened} />
  return <MetricChart result={result} opened={opened} />
}

function MetricChart({ result, opened }: ResultChartProps & { result: MetricResult }) {
  const { language } = useTexts()
  const volume = useVolume()
  const { metric, group_by } = result.request
  const overTime = TIME_GROUPS.some((group) => group === group_by)
  const points = result.segments.map(({ key, measure }) => ({
    key,
    name: nameSegment(result, key, language),
    value: measure.value,
    text: formatValue(metric, measure.value, language),
    note: volume(metric, measure),
  }))
  // Two dates do not make a line.
  if (overTime && points.length > 2) {
    return (
      <LineChart
        points={points}
        fromZero={METRICS[metric].unit === 'money'}
        formatTick={(value) => formatValue(metric, value, language)}
        opened={opened}
      />
    )
  }
  return (
    <BarChart
      opened={opened}
      limit={scaleLimit(metric)}
      rows={points.map(({ key, name, ...bar }) => ({
        key,
        title: name,
        bars: [{ ...bar, tone: 'current' }],
      }))}
    />
  )
}

/**
 * Both periods of each segment, with the change beside its name. The order comes from the
 * tool, which puts the largest change first (F5).
 */
function ComparisonChart({ result, opened }: ResultChartProps & { result: ComparisonResult }) {
  const { texts, language } = useTexts()
  const volume = useVolume()
  const { metric, first_period, second_period } = result.request
  const names = {
    prior: startSentence(formatPeriod(first_period, language)),
    current: startSentence(formatPeriod(second_period, language)),
  }
  const toRow = (key: string, title: string, change: Change) => ({
    key,
    title,
    bars: (['prior', 'current'] as const).map((tone) => {
      const measure = tone === 'prior' ? change.first : change.second
      return {
        tone,
        name: names[tone],
        value: measure.value,
        text: formatValue(metric, measure.value, language),
        note: volume(metric, measure),
      }
    }),
  })
  return (
    <BarChart
      opened={opened}
      limit={scaleLimit(metric)}
      rows={
        result.segments.length > 0
          ? result.segments.map(({ key, change }) => ({
              ...toRow(key, formatSegment(key, language), change),
              detail: formatChange(metric, change, language),
            }))
          : [toRow('total', texts.result.total, result.total)]
      }
      legend={
        <p aria-hidden="true" className="mb-4 flex flex-wrap gap-x-5 text-note">
          <span className="flex items-center gap-2">
            <span className="size-3 chart-prior" /> {names.prior}
          </span>
          <span className="flex items-center gap-2">
            <span className="size-3 chart-current" /> {names.current}
          </span>
        </p>
      }
    />
  )
}

/** A rate is part of a whole, so its bar is compared with 100%. */
function scaleLimit(metric: MetricId): number | undefined {
  return METRICS[metric].unit === 'percent' ? 1 : undefined
}
