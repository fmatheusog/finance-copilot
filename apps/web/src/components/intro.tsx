/** What the product does, and the fixed date that gives meaning to "last month". */
import { formatDay, TODAY } from '@finance-copilot/contracts'
import { useTexts } from '../i18n/language.tsx'

export function Intro() {
  const { texts } = useTexts()
  return (
    <div className="grid gap-x-12 gap-y-8 pt-6 pb-10 md:grid-cols-[1fr_15rem] lg:grid-cols-[1fr_17rem] md:items-end md:pt-10 lg:pb-12">
      <div>
        <h1 className="isolate max-w-[27ch] text-display font-extrabold tracking-[-0.02em] font-stretch-110% text-balance">
          {texts.intro.title}
          {/* Painted behind the line above, whose letters reach into this one. */}
          <span className="highlight relative -z-10 whitespace-nowrap">
            {texts.intro.titleMark}
          </span>
        </h1>
        <p className="mt-5 max-w-[58ch] text-body text-pretty">{texts.intro.lead}</p>
      </div>
      <Today />
    </div>
  )
}

/**
 * The last day of the dataset, which the whole system treats as today (ADR 0008). It looks
 * like a date stamp to make clear that it was set, and that it does not follow the clock.
 */
function Today() {
  const { texts, language } = useTexts()
  return (
    <div className="border-2 border-pine px-4 py-3">
      <p className="text-note font-medium">{texts.intro.today}</p>
      <p className="text-title font-bold font-stretch-condensed">
        <time dateTime={TODAY}>{formatDay(TODAY, language)}</time>
      </p>
      <p className="mt-1 text-note text-ink-soft text-pretty">{texts.intro.todayNote}</p>
    </div>
  )
}
