/**
 * A number and the query behind it: the promise of the product, shown instead of described.
 *
 * Nothing here is made up. It is the answer of the sample "What was our gross revenue in May
 * 2026?", about Aurora Livros, and the lines are from its query. If the dataset or the catalog
 * changes, this has to change too.
 */
import { formatPeriod, formatValue } from '@finance-copilot/contracts'
import { useTexts } from '../i18n/language.tsx'

const PERIOD = { from: '2026-05-01', to: '2026-05-31' }
const REVENUE_CENTS = 16_848_658

/** Parts of the SQL. The sign between them says that there is more. */
const SQL = `SELECT […]
  sum(p.amount_cents) AS numerator,
  […]
WHERE p.paid_on BETWEEN $1 AND $2
  AND p.status = 'approved'`

export function Example() {
  const { texts, language } = useTexts()
  return (
    <figure>
      <p className="text-lead text-pretty wrap-break-word">
        {texts.example.before}{' '}
        <strong className="highlight font-medium">
          {formatValue('gross_revenue', REVENUE_CENTS, language)}
          {'\u00a0'}
          <Code />
        </strong>{' '}
        {texts.example.after(formatPeriod(PERIOD, language))}
      </p>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 bg-bar p-3">
        <Code />
        <div className="font-mono text-note">
          <pre className="whitespace-pre-wrap wrap-break-word">{SQL}</pre>
          <p className="mt-2 flex flex-wrap gap-x-4 text-ink-soft">
            <span>$1 = {PERIOD.from}</span>
            <span>$2 = {PERIOD.to}</span>
          </p>
        </div>
      </div>
      <figcaption className="mt-2 text-note text-ink-soft">{texts.example.caption}</figcaption>
    </figure>
  )
}

/** The code that the number and its query share. */
function Code() {
  return <span className="font-mono text-note font-bold">r1</span>
}
