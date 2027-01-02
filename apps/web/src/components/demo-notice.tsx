/**
 * Permanent notice of the public demo: nothing on the page is being calculated now. The
 * visitor cannot close it, because it changes the meaning of everything else (F7).
 */
import { formatSegment } from '@finance-copilot/contracts'
import type { Answer } from '../answer/answer-state.ts'
import { useTexts } from '../i18n/language.tsx'
import { REPOSITORY_URL } from '../repository.ts'

export function DemoNotice({ origin }: { origin: Answer['origin'] }) {
  const { texts, language } = useTexts()
  return (
    <aside className="bg-pine text-on-pine">
      <p className="mx-auto max-w-[84rem] px-4 py-2.5 text-note font-medium md:px-8">
        {texts.demo.notice}{' '}
        {origin?.recorded_on
          ? `${texts.demo.current(origin.model, formatSegment(origin.recorded_on, language, 'day'))} `
          : null}
        <a
          href={REPOSITORY_URL}
          className="font-bold underline underline-offset-4 focus-visible:outline-on-pine"
        >
          {texts.demo.link}
        </a>
      </p>
    </aside>
  )
}
