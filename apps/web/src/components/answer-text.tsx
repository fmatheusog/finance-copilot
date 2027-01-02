/** The final text. It is always plain paragraphs: the model cannot add links or HTML. */
import { type Inline, METRICS } from '@finance-copilot/contracts'
import { createElement, Fragment, type ReactNode } from 'react'
import type { Answer } from '../answer/answer-state.ts'
import { useTexts } from '../i18n/language.tsx'
import { Notice } from './notice.tsx'

export function AnswerText({ text }: { text: NonNullable<Answer['text']> }) {
  const { texts, language } = useTexts()
  const { outcome, interpretation, paragraphs, suggested_metrics } = text
  const hasNumbers = [interpretation, ...paragraphs]
    .flat()
    .some((part) => part.type === 'value' && part.step !== null)
  return (
    <div className="grid gap-4">
      {outcome === 'declined' ? (
        <h3 className="text-lead font-bold">{texts.answer.declined}</h3>
      ) : null}
      {inOrder(paragraphs.map(toParagraph))}
      {interpretation.length > 0 ? (
        <p className="max-w-[65ch] text-ink-soft text-pretty">
          {texts.answer.understoodAs} {inOrder(interpretation.map(toNode))}
        </p>
      ) : null}
      {outcome === 'partly_answered' ? <Notice tone="info">{texts.answer.partly}</Notice> : null}
      {suggested_metrics.length > 0 ? (
        <section aria-labelledby="suggestions-title">
          <h3 id="suggestions-title" className="font-bold">
            {texts.answer.suggestions}
          </h3>
          <dl className="mt-2">
            {suggested_metrics.map((metric) => (
              <div key={metric} className="px-3 py-2 odd:bg-bar">
                <dt className="font-bold">{METRICS[metric].name[language]}</dt>
                <dd className="text-note text-ink-soft">{METRICS[metric].definition[language]}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      {hasNumbers ? <NumbersChecked /> : null}
    </div>
  )
}

/**
 * Puts pieces of text side by side, as if they were written by hand in the JSX. They arrive
 * together and never change, so they need no keys, and two equal pieces are not a problem.
 */
function inOrder(pieces: ReactNode[]): ReactNode {
  return createElement(Fragment, null, ...pieces)
}

function toParagraph(parts: Inline[]): ReactNode {
  return (
    <p className="max-w-[60ch] text-body text-pretty wrap-break-word">
      {inOrder(parts.map(toNode))}
    </p>
  )
}

/**
 * Writes a piece of a sentence. The values of the queries are highlighted.
 *
 * `bdi` isolates each value from the words around it. Without it, a character of the text that
 * changes the writing direction could show the digits of a checked number in another order.
 */
function toNode(part: Inline): ReactNode {
  if (part.type === 'text') return part.text
  // A fact about the dataset, such as the dates it covers, has no query to show.
  if (part.step === null)
    return (
      <strong>
        <bdi dir="ltr">{part.text}</bdi>
      </strong>
    )
  return (
    <span className="highlight font-medium">
      <bdi dir="ltr">{part.text}</bdi>
      {/* The space does not break, so that the code is never alone in a line. */}
      {'\u00a0'}
      <span className="font-mono text-note font-bold">{part.step}</span>
    </span>
  )
}

/** Says exactly what was checked: the numbers, and not the conclusion (ADR 0010). */
function NumbersChecked() {
  const { texts } = useTexts()
  return (
    <p className="max-w-[65ch] border-t border-rule pt-3 text-note text-ink-soft text-pretty">
      <strong className="text-ink">{texts.answer.checked}.</strong> {texts.answer.checkedNote}
    </p>
  )
}
