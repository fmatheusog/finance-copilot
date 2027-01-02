/** Questions with recorded answers. They work without a model and without quota. */
import type { Sample } from '@finance-copilot/contracts'
import { useRef } from 'react'
import type { Loadable } from '../answer/use-copilot.ts'
import { useTexts } from '../i18n/language.tsx'
import { FailureNotice } from './notice.tsx'

interface SamplesProps {
  samples: Loadable<Sample[]>
  onChoose: (sample: Sample) => void
  onRetry: () => void
}

export function Samples({ samples, onChoose, onRetry }: SamplesProps) {
  const { texts } = useTexts()
  const title = useRef<HTMLHeadingElement>(null)

  function retry() {
    // The button that was selected is about to disappear, and the focus with it.
    title.current?.focus({ preventScroll: true })
    onRetry()
  }

  return (
    <section aria-labelledby="samples-title">
      <h2 ref={title} id="samples-title" tabIndex={-1} className="text-lead font-bold outline-none">
        {texts.samples.title}
      </h2>
      <p className="text-ink-soft">{texts.samples.note}</p>
      <div className="mt-3">
        {samples.state === 'loading' ? (
          <div className="h-36 bg-bar motion-safe:animate-pulse">
            <span className="sr-only">{texts.samples.loading}</span>
          </div>
        ) : null}
        {/* Always on the page, so that a screen reader notices the failure inside it. */}
        <div role="status">
          {samples.state === 'failed' ? (
            <FailureNotice failure={samples.failure} onRetry={retry} />
          ) : null}
        </div>
        {samples.state === 'ready' ? (
          <SampleList samples={samples.value} onChoose={onChoose} />
        ) : null}
      </div>
    </section>
  )
}

function SampleList({ samples, onChoose }: Pick<SamplesProps, 'onChoose'> & { samples: Sample[] }) {
  const { texts, language } = useTexts()
  // The other language appears only when there is nothing in the current one.
  const sameLanguage = samples.filter((sample) => sample.language === language)
  const visible = sameLanguage.length > 0 ? sameLanguage : samples
  if (visible.length === 0) return <p>{texts.samples.empty}</p>
  return (
    <ul className="border-b border-rule">
      {visible.map((sample) => (
        <li key={sample.id} className="border-t border-rule">
          <button
            type="button"
            lang={sample.language}
            onClick={() => onChoose(sample)}
            className="group flex min-h-12 w-full items-center gap-3 py-2 text-left font-medium hover:bg-bar hover:px-2"
          >
            <span className="flex-1 text-pretty">{sample.question}</span>
            <svg
              viewBox="0 0 16 16"
              className="size-4 shrink-0 fill-none stroke-pine stroke-2"
              aria-hidden="true"
            >
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  )
}
