import type { Language } from '@finance-copilot/contracts'

/** Common words that exist in only one of the two languages. */
const WORDS: Record<Language, ReadonlySet<string>> = {
  en: new Set('the was were of in and is are to not for with there this from by only'.split(' ')),
  pt: new Set(
    'o os de da do das dos em e foi foram é são não para com uma um que na nos apenas'.split(' '),
  ),
}

/**
 * Says which of the two languages a text is in, by counting common words.
 *
 * A library would recognize many languages that are not needed here. Returns undefined when
 * there is no clear winner, which counts as a wrong answer.
 */
export function detectLanguage(text: string): Language | undefined {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  const count = (language: Language) => words.filter((word) => WORDS[language].has(word)).length
  const [en, pt] = [count('en'), count('pt')]
  if (en === pt) return undefined
  return en > pt ? 'en' : 'pt'
}
