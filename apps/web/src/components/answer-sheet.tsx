/** One question and everything about its answer. */
import { formatDay, type Store } from '@finance-copilot/contracts'
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Answer } from '../answer/answer-state.ts'
import type { LinkedValue } from '../answer/opened-value.ts'
import { LanguageProvider, useTexts } from '../i18n/language.tsx'
import { AnswerText } from './answer-text.tsx'
import { Button } from './button.tsx'
import { FailureNotice, Notice } from './notice.tsx'
import { isFinished, Result, type ResultView, resultId } from './result.tsx'
import { StepList } from './step-list.tsx'
import { Suggestions } from './suggestions.tsx'

interface AnswerSheetProps {
  answer: Answer
  store: Store | undefined
  onStop: () => void
}

/**
 * The sheet is at least as tall as the window: it does not jump while the answer grows, and
 * there is room to bring its title to the top.
 *
 * Everything inside uses the language of the answer, including the labels. If the visitor
 * changes the language of the page later, the sheet stays a document in one language.
 */
export function AnswerSheet({ answer, store, onStop }: AnswerSheetProps) {
  return (
    <LanguageProvider language={answer.language}>
      <article
        lang={answer.language}
        aria-labelledby="answer-title"
        className="grid min-h-svh content-start gap-6 px-5 py-8 md:px-8 md:py-10"
      >
        <SheetHeader answer={answer} store={store} onStop={onStop} />
        <AnswerBody answer={answer} />
      </article>
    </LanguageProvider>
  )
}

/**
 * The text on one side and the results on the other. On large screens the text stays in place
 * while the results scroll, so that a number and its evidence are visible together.
 */
function AnswerBody({ answer }: { answer: Answer }) {
  const [views, setViews] = useState<Record<string, ResultView>>({})
  const [opened, setOpened] = useState<LinkedValue | null>(null)
  const openedLink = useRef<HTMLElement>(null)
  const suggestions = answer.text?.suggested_metrics ?? []
  const setView = (step: string, view: ResultView) =>
    setViews((current) => ({ ...current, [step]: view }))

  /** Shows the query of a number and takes the visitor to it. */
  function openValue(value: LinkedValue, link: HTMLElement) {
    openedLink.current = link
    // The query is on the page before the scroll, which otherwise could stop too early.
    flushSync(() => {
      setOpened(value)
      setView(value.step, 'query')
    })
    const title = document.getElementById(resultId(value.step))
    title?.focus({ preventScroll: true })
    title?.scrollIntoView({ block: 'nearest' })
  }

  /** Goes back to the same number, so that the reading continues where it was. */
  function backToText() {
    openedLink.current?.focus({ preventScroll: true })
    openedLink.current?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="grid content-start gap-6 self-start lg:sticky lg:top-8">
        {answer.steps.length > 0 || answer.phase === 'running' ? (
          <StepList answer={answer} />
        ) : null}
        <Outcome answer={answer} onOpen={openValue} />
      </div>
      <div className="grid content-start gap-12">
        {answer.steps.filter(isFinished).map((step) => (
          <Result
            key={step.id}
            step={step}
            view={views[step.id] ?? null}
            onViewChange={(view) => setView(step.id, view)}
            opened={opened}
            onBack={backToText}
          />
        ))}
        {suggestions.length > 0 ? <Suggestions metrics={suggestions} /> : null}
      </div>
    </div>
  )
}

/** The question, who answers it and the button to stop. */
function SheetHeader({ answer, store, onStop }: AnswerSheetProps) {
  const { phase, question } = answer
  const title = useRef<HTMLHeadingElement>(null)

  // The component is created again for each question. Moving the focus here takes the
  // visitor, and a screen reader, to where the answer is going to appear.
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    title.current?.scrollIntoView({ block: 'start' })
  }, [])

  return (
    <header className="grid gap-x-8 gap-y-3 md:grid-cols-[1fr_auto]">
      <h2
        ref={title}
        id="answer-title"
        tabIndex={-1}
        className="max-w-[40ch] scroll-mt-10 text-title font-bold text-balance outline-none wrap-break-word"
      >
        {question}
      </h2>
      <p className="text-ink-soft md:col-start-1">
        <strong className="mr-2 text-ink">{store?.name}</strong> <Origin answer={answer} />
      </p>
      {phase === 'running' ? <StopButton onStop={onStop} title={title} /> : null}
    </header>
  )
}

interface StopButtonProps {
  onStop: () => void
  title: RefObject<HTMLHeadingElement | null>
}

/**
 * It disappears when the answer ends, also by itself. If it has the focus at that moment, the
 * focus goes to the title: the browser would send it to the top of the page.
 */
function StopButton({ onStop, title }: StopButtonProps) {
  const { texts } = useTexts()
  const button = useRef<HTMLButtonElement>(null)

  // Only the cleanup of a layout effect runs while the button is still on the page.
  useLayoutEffect(() => {
    const element = button.current
    return () => {
      if (document.activeElement === element) title.current?.focus({ preventScroll: true })
    }
  }, [title])

  return (
    <Button
      ref={button}
      onClick={onStop}
      className="self-start justify-self-start md:col-start-2 md:row-span-2 md:row-start-1"
    >
      {texts.answer.stop}
    </Button>
  )
}

/** Says if the answer is being made now or was recorded, and by which model (F7). */
function Origin({ answer: { origin, phase } }: { answer: Answer }) {
  const { texts, language } = useTexts()
  if (!origin) return phase === 'running' ? texts.answer.waiting : null
  if (!origin.recorded_on) return texts.answer.live(origin.model)
  return texts.answer.recorded(origin.model, formatDay(origin.recorded_on, language))
}

interface OutcomeProps {
  answer: Answer
  onOpen: (value: LinkedValue, link: HTMLElement) => void
}

/** The text, or the reason why there is none. */
function Outcome({ answer, onOpen }: OutcomeProps) {
  const { texts } = useTexts()
  const { phase, text, noText, failure, origin } = answer
  return (
    // The space is reserved, so that the text does not push the rest when it arrives.
    <div className="grid min-h-28 content-start gap-4">
      {text ? <AnswerText text={text} onOpen={onOpen} /> : null}
      {phase === 'running' && !text && !noText ? (
        <p className="text-ink-soft">{texts.answer.checking}</p>
      ) : null}
      {noText ? (
        <Notice tone="info" title={texts.answer.noText[noText].title}>
          {texts.answer.noText[noText].text}
        </Notice>
      ) : null}
      {phase === 'stopped' ? <Notice tone="info">{texts.answer.stopped}</Notice> : null}
      {failure ? (
        <div>
          <FailureNotice failure={failure} />
          {origin ? (
            <p className="mt-2 text-note text-ink-soft">
              {texts.failure.id} <span className="font-mono">{origin.question_id}</span>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
