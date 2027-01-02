/** Connects the page to its language and to the place where the answers come from. */
import type { AnswerSource } from './answer-source/answer-source.ts'
import { CopilotPage } from './copilot.tsx'
import { LanguageProvider, useLanguageChoice } from './i18n/language.tsx'

export function App({ source }: { source: AnswerSource }) {
  const [language, setLanguage] = useLanguageChoice()
  return (
    <LanguageProvider language={language}>
      <CopilotPage source={source} onLanguageChange={setLanguage} />
    </LanguageProvider>
  )
}
