/** What the product does, and the fixed date that gives meaning to "last month". */
import { formatDay, TODAY } from '@finance-copilot/contracts'
import { useTexts } from '../i18n/language.tsx'

export function Intro() {
  const { texts } = useTexts()
  return (
    <div className="pt-3 pb-7 md:pt-10 md:pb-10">
      <div>
        <h1 className="isolate max-w-[27ch] text-display font-extrabold tracking-[-0.02em] font-stretch-110% text-balance">
          {texts.intro.title}
          {/* Painted behind the line above, whose letters reach into this one. */}
          <span className="highlight relative -z-10 whitespace-nowrap">
            {texts.intro.titleMark}
          </span>
        </h1>
        <p className="mt-4 max-w-[58ch] text-body text-pretty md:mt-5">{texts.intro.lead}</p>
        <Today />
      </div>
    </div>
  )
}

/**
 * The last day of the dataset, which the whole system treats as today (ADR 0008). It looks
 * like a date stamp to make clear that it was set, and that it does not follow the clock. It
 * takes one line, because what the visitor came for is below it.
 */
function Today() {
  const { texts, language } = useTexts()
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui md:mt-5">
      {texts.intro.today}
      <time dateTime={TODAY} className="border-2 border-pine px-2 font-bold">
        {formatDay(TODAY, language)}
      </time>
      {/* On a phone it would push the questions off the first screen. */}
      <span className="hidden text-note text-ink-soft sm:inline">{texts.intro.todayNote}</span>
    </p>
  )
}
