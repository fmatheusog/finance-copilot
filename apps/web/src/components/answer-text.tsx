/** The final text. It is always plain paragraphs: the model cannot add links or HTML. */
import type { Inline } from '@finance-copilot/contracts'
import { createElement, Fragment, type MouseEvent, type ReactNode } from 'react'
import type { Answer } from '../answer/answer-state.ts'
import { isLinked, type LinkedValue } from '../answer/opened-value.ts'
import { useTexts } from '../i18n/language.tsx'
import { Notice } from './notice.tsx'
import { resultId } from './result.tsx'

/** Called with the selected number and its link, which later receives the focus back. */
type OpenValue = (value: LinkedValue, link: HTMLElement) => void

interface AnswerTextProps {
  text: NonNullable<Answer['text']>
  onOpen: OpenValue
}

export function AnswerText({ text, onOpen }: AnswerTextProps) {
  const { texts } = useTexts()
  const { outcome, interpretation, paragraphs } = text
  const hasNumbers = [interpretation, ...paragraphs].flat().some(isLinked)
  const write = (parts: Inline[]) => inOrder(parts.map((part) => toNode(part, onOpen)))
  return (
    <div className="grid grid-cols-1 gap-4">
      {outcome === 'declined' ? (
        <h3 className="text-lead font-bold">{texts.answer.declined}</h3>
      ) : null}
      {inOrder(paragraphs.map((parts) => toParagraph(write(parts))))}
      {interpretation.length > 0 ? (
        <p className="max-w-[65ch] text-ink-soft text-pretty wrap-anywhere">
          {texts.answer.understoodAs} {write(interpretation)}
        </p>
      ) : null}
      {outcome === 'partly_answered' ? <Notice tone="info">{texts.answer.partly}</Notice> : null}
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

function toParagraph(content: ReactNode): ReactNode {
  return <p className="max-w-[60ch] text-body text-pretty wrap-anywhere">{content}</p>
}

/**
 * Writes a piece of a sentence. The values of the queries become links to their results.
 *
 * `bdi` isolates each value from the words around it. Without it, a character of the text that
 * changes the writing direction could show the digits of a checked number in another order.
 */
function toNode(part: Inline, onOpen: OpenValue): ReactNode {
  if (part.type === 'text') return part.text
  const value = <bdi dir="ltr">{part.text}</bdi>
  // A fact about the dataset, such as the dates it covers, has no query to show.
  return isLinked(part) ? (
    <NumberLink value={part} onOpen={onOpen}>
      {value}
    </NumberLink>
  ) : (
    <strong>{value}</strong>
  )
}

interface NumberLinkProps {
  value: LinkedValue
  onOpen: OpenValue
  children: ReactNode
}

/** A highlighted number. It is a link, and not a button, because it breaks between lines. */
function NumberLink({ value, onOpen, children }: NumberLinkProps) {
  const { texts } = useTexts()
  function open(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    onOpen(value, event.currentTarget)
  }
  return (
    <a
      href={`#${resultId(value.step)}`}
      onClick={open}
      className="highlight scroll-my-32 font-medium hover:underline hover:decoration-2 hover:underline-offset-3"
    >
      {children}
      {/* The space does not break, so that the code is never alone in a line. */}
      {'\u00a0'}
      <span className="font-mono text-note font-bold">{value.step}</span>
      <span className="sr-only">, {texts.result.seeQuery}</span>
    </a>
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
