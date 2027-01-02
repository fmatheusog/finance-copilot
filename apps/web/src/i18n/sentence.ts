/** The names of `@finance-copilot/contracts` are labels. These functions fit them in a sentence. */
import { formatSegment, type Language } from '@finance-copilot/contracts'

/** Writes a segment in the middle of a sentence. Pix is the name of a product, so it stays. */
export function segmentInSentence(key: string, language: Language): string {
  const name = formatSegment(key, language)
  return key === 'pix' ? name : name.toLowerCase()
}

/** Starts a line with a capital letter. Portuguese writes the months in lowercase. */
export function startSentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
