/** What the visitor can ask instead, when something is outside the catalog (F6). */
import { METRICS, type MetricId } from '@finance-copilot/contracts'
import { useTexts } from '../i18n/language.tsx'

export function Suggestions({ metrics }: { metrics: MetricId[] }) {
  const { texts, language } = useTexts()
  return (
    <section aria-labelledby="suggestions-title">
      <h3 id="suggestions-title" className="text-lead font-bold">
        {texts.answer.suggestions}
      </h3>
      <dl className="mt-2">
        {metrics.map((metric) => (
          <div key={metric} className="px-3 py-2 odd:bg-bar">
            <dt className="font-bold">{METRICS[metric].name[language]}</dt>
            <dd className="text-note text-ink-soft">{METRICS[metric].definition[language]}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
