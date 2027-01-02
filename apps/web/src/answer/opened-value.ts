/**
 * The number that the visitor selected in the text.
 *
 * The same value is then highlighted in its result, so that the eye finds it again.
 */
import type { Inline } from '@finance-copilot/contracts'

/** A number of the text that came from a query. */
export type LinkedValue = Extract<Inline, { type: 'value' }> & { step: string }

export function isLinked(part: Inline): part is LinkedValue {
  return part.type === 'value' && part.step !== null
}

/**
 * The part of a result that a reference points to: `total`, or the key of a segment, as in
 * `r1.credit_card.change`. Null when the value came from another result.
 */
export function openedPart(opened: LinkedValue | null, step: string): string | null {
  return opened?.step === step ? (opened.reference.split('.')[1] ?? null) : null
}
