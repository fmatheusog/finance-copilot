/**
 * Where a result came from: what the metric means, what was asked and the SQL that ran, with
 * its parameters. Anyone with the local system can run the same query and compare (F3).
 */
import {
  type ComparisonResult,
  type ExecutedQuery,
  formatPeriod,
  formatSegment,
  GROUPING_LABELS,
  METRICS,
  type MetricResult,
} from '@finance-copilot/contracts'
import type { LinkedValue } from '../answer/opened-value.ts'
import { useTexts } from '../i18n/language.tsx'
import { startSentence } from '../i18n/sentence.ts'
import { Button } from './button.tsx'

interface EvidenceProps {
  result: MetricResult | ComparisonResult
  /** The number of the text that brought the visitor here. */
  opened: LinkedValue | null
  onBack: () => void
}

export function Evidence({ result, opened, onBack }: EvidenceProps) {
  const { texts, language } = useTexts()
  const { request, queries } = result
  const period =
    result.kind === 'metric'
      ? formatPeriod(result.request.period, language)
      : texts.step.compared(
          formatPeriod(result.request.first_period, language),
          formatPeriod(result.request.second_period, language),
        )
  const filters = Object.values(request.filters ?? {}).map((key) => formatSegment(key, language))
  return (
    <div className="grid gap-5">
      {opened ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 bg-bar p-3">
          <p className="min-w-0 flex-1 basis-60">
            <strong className="highlight">{opened.text}</strong>
            <span className="mt-1.5 block text-note text-ink-soft">
              {texts.evidence.opened}{' '}
              <code className="font-mono wrap-anywhere text-ink">{opened.reference}</code>
            </span>
          </p>
          <Button onClick={onBack}>{texts.evidence.back}</Button>
        </div>
      ) : null}
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
        <Fact
          name={texts.evidence.definition}
          value={METRICS[request.metric].definition[language]}
        />
        <Fact name={texts.evidence.period} value={startSentence(period)} />
        <Fact
          name={texts.evidence.grouping}
          value={
            request.group_by ? GROUPING_LABELS[request.group_by][language] : texts.evidence.none
          }
        />
        <Fact name={texts.evidence.filters} value={filters.join(', ') || texts.evidence.none} />
      </dl>
      {queries.map((query, index) => (
        <Query
          // The same SQL can run twice, and then the parameters are different.
          key={query.sql + query.parameters.join()}
          query={query}
          title={
            queries.length > 1
              ? texts.evidence.sqlOf(index + 1, queries.length)
              : texts.evidence.sql
          }
        />
      ))}
      <p className="max-w-[65ch] text-note text-ink-soft text-pretty">{texts.evidence.isolation}</p>
    </div>
  )
}

function Fact({ name, value }: { name: string; value: string }) {
  return (
    <div className="contents">
      <dt className="-mb-3 text-ink-soft sm:mb-0">{name}</dt>
      <dd className="max-w-[60ch] text-pretty">{value}</dd>
    </div>
  )
}

/** Long lines wrap instead of scrolling, so that no part of the query is out of sight. */
function Query({ query, title }: { query: ExecutedQuery; title: string }) {
  const { texts } = useTexts()
  // PostgreSQL numbers them from 1, and the SQL uses these names.
  const parameters = query.parameters.map((value, index) => ({ name: `$${index + 1}`, value }))
  return (
    <div>
      <h4 className="mb-1.5 font-bold">{title}</h4>
      <pre className="bg-bar p-3 font-mono text-note whitespace-pre-wrap wrap-break-word">
        <code>{query.sql}</code>
      </pre>
      {parameters.length > 0 ? (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <span className="text-ink-soft">{texts.evidence.parameters}</span>
          {parameters.map(({ name, value }) => (
            <code key={name} className="font-mono text-note leading-[1.7]">
              {name} = {value}
            </code>
          ))}
        </p>
      ) : null}
    </div>
  )
}
