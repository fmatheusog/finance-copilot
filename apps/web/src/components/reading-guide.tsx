/** What the sheet shows before the first question: how to read an answer. */
import { useTexts } from '../i18n/language.tsx'
import { Example } from './example.tsx'

export function ReadingGuide() {
  const { texts } = useTexts()
  return (
    <section aria-labelledby="guide-title" className="px-5 py-8 md:px-8 md:py-12">
      <h2 id="guide-title" className="text-title font-bold">
        {texts.guide.title}
      </h2>
      {/* On large screens the example is beside the title of the page, above the questions. */}
      <div className="mt-5 max-w-[36rem] xl:hidden">
        <Example />
      </div>
      <ol className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-3">
        {texts.guide.steps.map((step) => (
          <li key={step.title} className="border-t-2 border-ink pt-3">
            <h3 className="text-body font-bold">{step.title}</h3>
            <p className="mt-1 max-w-[42ch] text-ink-soft text-pretty">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
