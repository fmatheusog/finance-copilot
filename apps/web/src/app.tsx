/** Connects the page to its language and to the place where the answers come from. */
import { useState } from 'react'
import type { AnswerSource } from './answer-source/answer-source.ts'
import { CopilotPage } from './copilot.tsx'
import { LanguageProvider, useLanguageChoice } from './i18n/language.tsx'

export function App({ source }: { source: AnswerSource }) {
  const [language, setLanguage] = useLanguageChoice()
  const [attempt, setAttempt] = useState(0)
  return (
    <LanguageProvider language={language}>
      {/* A new key creates the page again, which is all that "try again" needs. */}
      <CopilotPage
        key={attempt}
        source={source}
        onLanguageChange={setLanguage}
        onRetry={() => setAttempt((count) => count + 1)}
      />
    </LanguageProvider>
  )
}
