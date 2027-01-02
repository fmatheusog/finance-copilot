/** The page. */
import { Footer } from './components/footer.tsx'
import { Header } from './components/header.tsx'
import { Intro } from './components/intro.tsx'
import { ReadingGuide } from './components/reading-guide.tsx'
import { LanguageProvider, useLanguageChoice } from './i18n/language.tsx'

export function App() {
  const [language, setLanguage] = useLanguageChoice()
  return (
    <LanguageProvider language={language}>
      <div className="mx-auto max-w-[84rem] px-4 pb-16 md:px-8">
        <Header onLanguageChange={setLanguage} />
        <main>
          <Intro />
          <div className="sheet">
            <ReadingGuide />
          </div>
        </main>
        <Footer />
      </div>
    </LanguageProvider>
  )
}
