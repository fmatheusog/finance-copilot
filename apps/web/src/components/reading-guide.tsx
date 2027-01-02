/**
 * What the sheet shows before the first question: how to read an answer.
 *
 * The drawings have blank spaces where numbers would be. An example with values could be
 * taken for a real answer, and this project never shows one that no run produced.
 */
import type { ReactNode } from 'react'
import { useTexts } from '../i18n/language.tsx'

export function ReadingGuide() {
  const { texts } = useTexts()
  return (
    <section aria-labelledby="guide-title" className="px-5 py-8 md:px-8 md:py-12">
      <h2 id="guide-title" className="text-title font-bold">
        {texts.guide.title}
      </h2>
      <ol className="mt-8 grid gap-10 md:grid-cols-3 md:gap-8">
        {texts.guide.steps.map((step, index) => (
          <li key={step.title}>
            <div aria-hidden="true" className="h-28 bg-bar p-4">
              {DRAWINGS[index]}
            </div>
            <h3 className="mt-4 text-body font-bold">{step.title}</h3>
            <p className="mt-1 max-w-[42ch] text-ink-soft text-pretty">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A blank line of text, or the blank space of a number. */
function Blank({ className }: { className: string }) {
  return <span className={`inline-block h-2.5 ${className}`} />
}

function Code({ children }: { children: string }) {
  return <span className="font-mono text-note font-bold">{children}</span>
}

const DRAWINGS: ReactNode[] = [
  <span key="question" className="flex h-full flex-col justify-between">
    <Blank className="w-4/5 bg-ink" />
    <span className="grid grid-cols-3 gap-2">
      {['metric', 'period', 'group'].map((part) => (
        <span key={part} className="border border-control py-1.5 text-center">
          <Blank className="w-1/2 bg-control" />
        </span>
      ))}
    </span>
  </span>,
  <span key="codes" className="flex h-full flex-col justify-between">
    {['r1', 'r2', 'r3'].map((code, index) => (
      <span key={code} className="flex items-center gap-3">
        <Code>{code}</Code>
        <Blank className={`bg-pine ${['w-3/4', 'w-1/2', 'w-1/4'][index]}`} />
      </span>
    ))}
  </span>,
  <span key="text" className="flex h-full flex-col justify-between">
    <span className="flex items-center gap-2">
      <Blank className="w-1/4 bg-ink-soft" />
      <span className="highlight flex items-center gap-2 px-2">
        <Blank className="w-16 bg-ink" />
        <Code>r1</Code>
      </span>
      <Blank className="flex-1 bg-ink-soft" />
    </span>
    <Blank className="w-11/12 bg-ink-soft" />
    <Blank className="w-1/2 bg-ink-soft" />
  </span>,
]
