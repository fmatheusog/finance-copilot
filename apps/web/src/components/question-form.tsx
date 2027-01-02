/** Field for a free question. It exists only when a model is connected. */
import { MAX_QUESTION_LENGTH } from '@finance-copilot/contracts'
import { type KeyboardEvent, type SubmitEvent, useRef, useState } from 'react'
import { useTexts } from '../i18n/language.tsx'
import { Button } from './button.tsx'

/** From this number on, the visitor sees how many characters are left. */
const SHOW_COUNT_UNDER = 100

interface QuestionFormProps {
  onAsk: (question: string) => void
  /** True until the API knows the store, because a question is always about one. */
  disabled: boolean
}

export function QuestionForm({ onAsk, disabled }: QuestionFormProps) {
  const { texts } = useTexts()
  const [question, setQuestion] = useState('')
  const [empty, setEmpty] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const left = MAX_QUESTION_LENGTH - question.length

  function submit(event: SubmitEvent) {
    event.preventDefault()
    // Enter submits the form even while its button is disabled.
    if (disabled) return
    if (question.trim() === '') {
      setEmpty(true)
      field.current?.focus()
      return
    }
    onAsk(question.trim())
  }

  /** A question is one sentence, so Enter sends it. Shift + Enter still breaks the line. */
  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    // While composing an accent or a character, Enter only confirms it.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="question" className="block text-lead font-bold">
        {texts.question.label}
      </label>
      <p id="question-hint" className="text-ink-soft">
        {texts.question.hint}
      </p>
      <textarea
        ref={field}
        id="question"
        value={question}
        rows={3}
        maxLength={MAX_QUESTION_LENGTH}
        aria-invalid={empty}
        aria-describedby={`${empty ? 'question-error ' : ''}question-hint question-privacy`}
        onChange={(event) => {
          setQuestion(event.target.value)
          setEmpty(false)
        }}
        onKeyDown={sendOnEnter}
        className="mt-3 block w-full resize-y rounded border border-control bg-sheet p-3 text-lead aria-invalid:border-2 aria-invalid:border-alert"
      />
      {empty ? (
        <p id="question-error" role="alert" className="mt-1 font-bold text-alert">
          {texts.question.empty}
        </p>
      ) : null}
      <div className="mt-3 flex items-center gap-4">
        <Button type="submit" variant="primary" disabled={disabled}>
          {texts.question.submit}
        </Button>
        {left < SHOW_COUNT_UNDER ? (
          <p className="text-note tabular-nums">{texts.question.left(left)}</p>
        ) : null}
      </div>
      <p id="question-privacy" className="mt-4 max-w-[65ch] text-note text-ink-soft text-pretty">
        {texts.question.privacy}
      </p>
    </form>
  )
}
