/** Who made this, with what, and where the code is. It is on the page at every width. */
import { useTexts } from '../i18n/language.tsx'
import { REPOSITORY_URL } from '../repository.ts'

export function Footer() {
  const { texts } = useTexts()
  return (
    <footer className="flex flex-wrap items-center gap-x-6 pt-8 text-note text-ink-soft">
      <p>
        {texts.footer.author} {texts.footer.stack}
      </p>
      <a
        href={REPOSITORY_URL}
        className="flex min-h-11 items-center font-bold text-ink underline underline-offset-4"
      >
        {texts.footer.source}
      </a>
    </footer>
  )
}
