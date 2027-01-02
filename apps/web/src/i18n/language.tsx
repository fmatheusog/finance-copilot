/**
 * Language of the interface.
 *
 * The same choice is sent with each question, so a visitor who reads in Portuguese also
 * gets the answer in Portuguese.
 */
import { LANGUAGES, type Language } from '@finance-copilot/contracts'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { readPreference, writePreference } from '../preferences/storage.ts'
import { TEXTS, type Texts } from './texts.ts'

const LanguageContext = createContext<Language>('en')

/** The texts of the current language, and the language itself for the functions of contracts. */
export function useTexts(): { texts: Texts; language: Language } {
  const language = useContext(LanguageContext)
  return { texts: TEXTS[language], language }
}

/** The remembered language or, on the first visit, the first one the browser asks for. */
function initialLanguage(): Language {
  const candidates = [readPreference('language'), ...navigator.languages]
  for (const candidate of candidates) {
    const found = LANGUAGES.find((language) => candidate?.toLowerCase().startsWith(language))
    if (found) return found
  }
  return 'en'
}

/** State of the language switch. It also tells the browser, for screen readers and spelling. */
export function useLanguageChoice(): [Language, (language: Language) => void] {
  const [language, setLanguage] = useState(initialLanguage)

  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en'
  }, [language])

  return [
    language,
    (next) => {
      setLanguage(next)
      writePreference('language', next)
    },
  ]
}

/** Gives a language to everything inside. */
export function LanguageProvider({
  language,
  children,
}: {
  language: Language
  children: ReactNode
}) {
  return <LanguageContext value={language}>{children}</LanguageContext>
}
