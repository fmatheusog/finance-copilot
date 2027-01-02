/** Explains something that did not go as expected, and what the visitor can do. */
import type { ReactNode } from 'react'
import type { Failure } from '../answer-source/answer-source.ts'
import { useTexts } from '../i18n/language.tsx'
import { Button } from './button.tsx'

interface NoticeProps {
  /** `alert` is a failure. `info` is an expected situation, such as a declined question. */
  tone: 'alert' | 'info'
  title?: string
  children: ReactNode
}

export function Notice({ tone, title, children }: NoticeProps) {
  return (
    <div className={`p-4 ${tone === 'alert' ? 'bg-alert-wash' : 'bg-bar'}`}>
      {title ? (
        <p className={`mb-1 font-bold ${tone === 'alert' ? 'text-alert' : ''}`}>{title}</p>
      ) : null}
      <div className="max-w-[65ch] text-pretty">{children}</div>
    </div>
  )
}

interface FailureNoticeProps {
  failure: Failure
  /** Says that the samples still work, when what failed is something they do not use. */
  offerSamples?: boolean
  onRetry?: (() => void) | undefined
}

/** The notice of a failure. All of them have a title, a next step and, when useful, a retry. */
export function FailureNotice({ failure, offerSamples = false, onRetry }: FailureNoticeProps) {
  const { texts } = useTexts()
  const { title, text } = texts.failures[failure.code]
  return (
    <Notice tone="alert" title={title}>
      <p>
        {text} {offerSamples ? texts.failure.samples : null}
      </p>
      {failure.retryAfter ? (
        <p className="mt-1">{texts.failure.wait(Math.ceil(failure.retryAfter))}</p>
      ) : null}
      {onRetry ? (
        <Button className="mt-3" onClick={onRetry}>
          {texts.failure.retry}
        </Button>
      ) : null}
    </Notice>
  )
}
