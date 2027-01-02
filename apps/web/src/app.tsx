/** The page. */
import { Header } from './components/header.tsx'
import { LanguageProvider, useLanguageChoice } from './i18n/language.tsx'

export function App() {
  const [language, setLanguage] = useLanguageChoice()
  return (
    <LanguageProvider language={language}>
      <div className="mx-auto max-w-[84rem] px-4 pb-16 md:px-8">
        <Header onLanguageChange={setLanguage} />
        <main>
          <h1 className="py-10 text-display font-extrabold">Finance Copilot</h1>
        </main>
      </div>
    </LanguageProvider>
  )
}
