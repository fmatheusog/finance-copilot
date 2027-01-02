/** The queries of an answer, in the order they happen (F2 and F4). */
import type { Answer, Step } from '../answer/answer-state.ts'
import { describeRequest } from '../i18n/describe-request.ts'
import { useTexts } from '../i18n/language.tsx'

export function StepList({ answer }: { answer: Answer }) {
  const { texts } = useTexts()
  return (
    <section aria-labelledby="steps-title">
      <h3 id="steps-title" className="text-ui font-bold">
        {texts.answer.steps}
      </h3>
      <ol className="@container mt-2">
        {answer.steps.map((step) => (
          <StepRow key={step.id} step={step} ended={answer.phase !== 'running'} />
        ))}
      </ol>
      {answer.steps.length === 0 && answer.phase === 'running' ? (
        <p className="text-ink-soft">{texts.answer.thinking}</p>
      ) : null}
    </section>
  )
}

function StepRow({ step, ended }: { step: Step; ended: boolean }) {
  const { texts, language } = useTexts()
  const description = step.request ? describeRequest(step.request, language) : null
  const problem = step.status === 'refused' || step.status === 'timeout'
  // A query that was running when the answer ended will never finish.
  const status = step.status === 'running' && ended ? 'unfinished' : step.status
  return (
    // With enlarged text, the status goes below the description in a narrow column.
    <li className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 px-3 py-2.5 odd:bg-bar @xs:grid-cols-[2.5rem_minmax(0,1fr)_auto]">
      <span className="font-mono font-bold">{step.id}</span>
      <div>
        <p className="font-bold">{description?.metric ?? texts.step.unknownRequest}</p>
        <p className="text-note text-ink-soft text-pretty">{description?.details}</p>
        {problem ? (
          <p className="mt-1 text-note text-pretty">
            {step.status === 'refused' ? texts.step.refusedNote : texts.step.timeoutNote}
          </p>
        ) : null}
      </div>
      <p
        className={`col-start-2 flex min-h-[1.45em] items-center gap-2 text-note wrap-anywhere @xs:col-start-auto ${problem ? 'font-bold text-alert' : 'text-ink-soft'}`}
      >
        {status === 'running' ? (
          <span aria-hidden="true" className="size-2 bg-pine motion-safe:animate-pulse" />
        ) : null}
        {texts.step[status]}
      </p>
    </li>
  )
}
