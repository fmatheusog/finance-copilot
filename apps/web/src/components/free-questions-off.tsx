/** Takes the place of the question field when there is no model to answer. */
import type { AnswerSource } from '../answer-source/answer-source.ts'
import { useTexts } from '../i18n/language.tsx'
import { REPOSITORY_URL } from '../repository.ts'

export function FreeQuestionsOff({ kind }: { kind: AnswerSource['kind'] }) {
  const { texts } = useTexts()
  const demo = kind === 'recorded'
  return (
    <section aria-labelledby="closed-title">
      <h2 id="closed-title" className="text-lead font-bold">
        {demo ? texts.closed.demoTitle : texts.closed.apiTitle}
      </h2>
      <p className="mt-1 max-w-[50ch] text-ink-soft text-pretty">
        {demo ? texts.closed.demo : texts.closed.api}
      </p>
      <a
        href={REPOSITORY_URL}
        className="mt-1 inline-flex min-h-11 items-center font-bold text-pine underline underline-offset-4"
      >
        {texts.closed.link}
      </a>
    </section>
  )
}
