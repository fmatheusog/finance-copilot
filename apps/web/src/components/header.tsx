/** Top of the page: the name of the product and the preferences of the visitor. */
import { LANGUAGES, type Language } from '@finance-copilot/contracts'
import { useTexts } from '../i18n/language.tsx'
import { useTheme } from '../preferences/theme.ts'
import { REPOSITORY_URL } from '../repository.ts'

const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', pt: 'Português' }

interface HeaderProps {
  onLanguageChange: (language: Language) => void
}

export function Header({ onLanguageChange }: HeaderProps) {
  const { texts, language } = useTexts()
  return (
    <header className="flex flex-wrap items-center gap-x-3 py-4">
      <p className="flex flex-1 basis-32 items-center gap-2.5 text-body leading-tight font-bold">
        <Mark />
        Finance Copilot
      </p>
      <div className="flex items-center gap-3">
        <a
          href={REPOSITORY_URL}
          className="hidden min-h-11 items-center px-2 underline underline-offset-4 md:flex"
        >
          {texts.header.source}
        </a>
        <fieldset className="flex" aria-label={texts.header.language}>
          {LANGUAGES.map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={code === language}
              onClick={() => onLanguageChange(code)}
              className="size-11 rounded font-medium text-ink-soft hover:bg-bar aria-pressed:font-bold aria-pressed:text-ink aria-pressed:underline aria-pressed:decoration-2 aria-pressed:underline-offset-[6px]"
            >
              {code.toUpperCase()}
              <span className="sr-only">: {LANGUAGE_NAMES[code]}</span>
            </button>
          ))}
        </fieldset>
        <ThemeButton />
      </div>
    </header>
  )
}

/** The sign of the product: a line of a document with the highlighter over it. */
function Mark() {
  return (
    <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
      <path d="M2 4h13M2 20h17" className="stroke-ink" strokeWidth="2.5" />
      <path d="M2 12h20" className="stroke-mark" strokeWidth="8" />
      <path d="M5 12h9" className="stroke-ink" strokeWidth="2.5" />
    </svg>
  )
}

/** Switches between light and dark. The icon and the name say what the button will do. */
function ThemeButton() {
  const { texts } = useTexts()
  const [theme, switchTheme] = useTheme()
  return (
    <button
      type="button"
      onClick={switchTheme}
      aria-label={theme === 'dark' ? texts.header.toLight : texts.header.toDark}
      className="-mr-2.5 grid size-11 place-items-center rounded hover:bg-bar"
    >
      <svg viewBox="0 0 20 20" className="size-5 fill-current" aria-hidden="true">
        {theme === 'dark' ? (
          <>
            <circle cx="10" cy="10" r="4" />
            <path
              d="M10 1v3M10 16v3M1 10h3M16 10h3M3.6 3.6l2.2 2.2M14.2 14.2l2.2 2.2M16.4 3.6l-2.2 2.2M5.8 14.2l-2.2 2.2"
              className="stroke-current"
              strokeWidth="1.75"
            />
          </>
        ) : (
          <path d="M16.9 12.6A7.5 7.5 0 0 1 7.4 3.1a7.5 7.5 0 1 0 9.5 9.5Z" />
        )}
      </svg>
    </button>
  )
}
