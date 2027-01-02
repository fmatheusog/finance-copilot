import type { Answer } from '../answer/answer-state.ts'
import { describeRequest } from '../i18n/describe-request.ts'
import { useTexts } from '../i18n/language.tsx'
import { TEXTS, type Texts } from '../i18n/texts.ts'

/**
 * Tells a screen reader what changed, without interrupting it.
 *
 * It is the only live region of the answer. Marking the whole sheet as one would read every
 * table aloud. A query is announced when it finishes, and not when it starts, to say half as
 * much; the text is not read, because the visitor can go to it when it is ready.
 */
export function Announcer({ answer }: { answer: Answer | null }) {
  const { texts } = useTexts()
  return (
    <p role="status" className="sr-only">
      {answer ? announcement(answer, texts) : null}
    </p>
  )
}

function announcement(answer: Answer, texts: Texts): string {
  const { phase, failure, noText, steps, language } = answer
  if (failure) return texts.failures[failure.code].title
  if (phase === 'stopped') return texts.announce.stopped
  if (phase === 'done') return noText ? texts.announce.noText : texts.announce.ready

  const last = steps.findLast((step) => step.status !== 'running')
  if (!last) return texts.announce.asked
  if (last.status === 'refused') return texts.step.refusedNote
  if (last.status === 'timeout') return texts.step.timeoutNote
  const name = last.request ? describeRequest(last.request, language).metric : ''
  return TEXTS[language].announce.step(last.id, name)
}
