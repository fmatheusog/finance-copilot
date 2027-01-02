/** The whole page: the preferences, the store, the question and the sheet with the answer. */
import { type Language, PRODUCT_CATEGORIES, type Store } from '@finance-copilot/contracts'
import { useRef } from 'react'
import { type Copilot, type StoreNotice, useCopilot } from './answer/use-copilot.ts'
import type { AnswerSource } from './answer-source/answer-source.ts'
import { Announcer } from './components/announcer.tsx'
import { AnswerSheet } from './components/answer-sheet.tsx'
import { DemoNotice } from './components/demo-notice.tsx'
import { Footer } from './components/footer.tsx'
import { FreeQuestionsOff } from './components/free-questions-off.tsx'
import { Header } from './components/header.tsx'
import { Intro } from './components/intro.tsx'
import { FailureNotice, Notice } from './components/notice.tsx'
import { QuestionForm } from './components/question-form.tsx'
import { ReadingGuide } from './components/reading-guide.tsx'
import { Samples } from './components/samples.tsx'
import { SheetBoundary } from './components/sheet-boundary.tsx'
import { StorePicker, StorePickerPlaceholder } from './components/store-picker.tsx'
import { useTexts } from './i18n/language.tsx'
import { segmentInSentence } from './i18n/sentence.ts'

interface CopilotPageProps {
  source: AnswerSource
  onLanguageChange: (language: Language) => void
}

export function CopilotPage({ source, onLanguageChange }: CopilotPageProps) {
  const copilot = useCopilot(source)
  const { status, answer, notice } = copilot
  const stores = status.state === 'ready' ? status.value.stores : []
  const content = useRef<HTMLElement>(null)
  const storeOf = (id: string | undefined) => stores.find((store) => store.id === id)

  function retryStatus() {
    // The button that was selected is about to disappear, and the focus with it.
    content.current?.focus({ preventScroll: true })
    copilot.retryStatus()
  }

  return (
    <>
      {source.kind === 'recorded' ? <DemoNotice origin={answer?.origin ?? null} /> : null}
      <div className="mx-auto max-w-[84rem] px-4 pb-16 md:px-8">
        <Header onLanguageChange={onLanguageChange} />
        <main ref={content} tabIndex={-1} className="outline-none">
          <Intro />
          {/* A screen reader only reads what changes inside a region that already exists, so
              the ones of this page are always there, also when they are empty. */}
          <div role="status">
            {status.state === 'failed' ? (
              <FailureNotice failure={status.failure} onRetry={retryStatus} />
            ) : null}
          </div>
          {status.state === 'failed' ? null : (
            <>
              {status.state === 'loading' ? (
                <StorePickerPlaceholder />
              ) : (
                <StorePicker
                  stores={stores}
                  selected={copilot.store}
                  onChoose={copilot.chooseStore}
                />
              )}
              <div className="sheet">
                <div role="status">
                  {notice ? (
                    <ChangeOfStore
                      notice={notice}
                      name={notice.type === 'switched' ? storeOf(notice.store)?.name : undefined}
                    />
                  ) : null}
                </div>
                <Products store={storeOf(copilot.store ?? undefined)} />
                <Desk copilot={copilot} kind={source.kind} />
                <div className="mx-5 border-t-2 border-dashed border-rule md:-mx-9" />
                {answer ? (
                  // The key gives each question a new sheet, also after one that broke.
                  <SheetBoundary key={answer.run}>
                    <AnswerSheet
                      answer={answer}
                      store={storeOf(answer.origin?.store ?? copilot.store ?? undefined)}
                      onStop={copilot.stop}
                      onRepeat={copilot.repeat}
                      onAskAnother={goToQuestions}
                    />
                  </SheetBoundary>
                ) : (
                  <ReadingGuide />
                )}
              </div>
            </>
          )}
          <Announcer answer={answer} />
        </main>
        <Footer />
      </div>
    </>
  )
}

/** Takes the focus to the field or, without a model, to the samples. */
function goToQuestions() {
  const field = document.querySelector<HTMLTextAreaElement>('#question')
  const start = field ?? document.getElementById('samples-title')
  start?.focus({ preventScroll: true })
  start?.scrollIntoView({ block: 'center' })
  // The previous question is still there. Selected, it gives its place to what is typed.
  field?.select()
}

/** Says that the store changed without a direct request from the visitor. */
function ChangeOfStore({ notice, name = '' }: { notice: StoreNotice; name?: string | undefined }) {
  const { texts } = useTexts()
  return (
    <div className="px-5 pt-6 md:px-8">
      <Notice tone="info">
        {notice.type === 'switched' ? texts.stores.switched(name) : texts.stores.canceled}
      </Notice>
    </div>
  )
}

/**
 * What the selected store sells, to give ideas for questions. The description that comes with
 * the store exists only in English, so this uses the categories, which have both languages.
 */
function Products({ store }: { store: Store | undefined }) {
  const { texts, language } = useTexts()
  if (!store) return null
  const categories = PRODUCT_CATEGORIES[store.id].map((category) =>
    segmentInSentence(category, language),
  )
  const list = new Intl.ListFormat(language).format(categories)
  return <p className="px-5 pt-7 font-medium md:px-8">{texts.stores.categories(list)}</p>
}

interface DeskProps {
  copilot: Copilot
  kind: AnswerSource['kind']
}

/** Where a question starts. Without a live model, the samples take the main place. */
function Desk({ copilot, kind }: DeskProps) {
  const { language } = useTexts()
  const { status, samples } = copilot
  const samplesList = (
    <Samples samples={samples} onChoose={copilot.askSample} onRetry={copilot.retrySamples} />
  )
  const live = kind === 'api' && status.state === 'ready' && status.value.live_model !== null
  return (
    <div className="grid gap-x-12 gap-y-10 px-5 pt-6 pb-9 md:grid-cols-2 md:px-8 lg:grid-cols-[1.2fr_1fr]">
      {live ? (
        <>
          <QuestionForm
            onAsk={(question) => copilot.ask(question, language)}
            disabled={samples.state !== 'ready'}
          />
          {samplesList}
        </>
      ) : (
        <>
          {samplesList}
          {status.state === 'ready' ? <FreeQuestionsOff kind={kind} /> : null}
        </>
      )}
    </div>
  )
}
