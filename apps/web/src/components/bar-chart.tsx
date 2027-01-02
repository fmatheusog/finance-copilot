/**
 * Horizontal bars, for categories and for comparisons between two periods.
 *
 * They are HTML and not SVG: the browser places and wraps the text, and a screen reader
 * reads a list with names and values. Each bar has its value beside it, so nothing depends
 * on color, on a scale or on pointing with the mouse.
 */
import type { ReactNode } from 'react'

export interface Bar {
  /** Name of what the bar measures, when it is not in the title of the row. */
  name?: string
  value: number | null
  text: string
  /** How many attempts or orders are behind a ratio. */
  note?: string | undefined
  tone: 'current' | 'prior'
}

export interface BarRow {
  key: string
  title: string
  /** Shown next to the title, such as the change between two periods. */
  detail?: string
  bars: Bar[]
}

interface BarChartProps {
  rows: BarRow[]
  /** Largest value of the scale, when it has one. Rates always go up to 100%. */
  limit?: number | undefined
  /** Key of the row that the visitor opened from the text. */
  opened: string | null
  legend?: ReactNode
}

export function BarChart({ rows, limit, opened, legend }: BarChartProps) {
  const values = rows.flatMap((row) => row.bars.map((bar) => bar.value ?? 0))
  const scale = { min: Math.min(0, ...values), max: limit ?? Math.max(0, ...values) }
  const hasNotes = rows.some((row) => row.bars.some((bar) => bar.note))
  return (
    <div>
      {legend}
      <ul className={`grid gap-5 ${hasNotes ? '[--room:12rem]' : '[--room:7.5rem]'}`}>
        {rows.map((row) => (
          <li key={row.key}>
            <p className="mb-1.5 flex flex-wrap justify-between gap-x-4">
              <span className={`font-bold ${row.key === opened ? 'highlight' : ''}`}>
                {row.title}
              </span>
              {row.detail ? <span>{row.detail}</span> : null}
            </p>
            {row.bars.map((bar) => (
              <BarLine key={bar.tone} bar={bar} scale={scale} />
            ))}
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * One bar and its value. `--room` is the space kept for the text, and the rest is the scale.
 * A bar below zero ends where the others start, and its text stays on the same side as
 * theirs, so that the values are easy to compare.
 */
function BarLine({ bar, scale }: { bar: Bar; scale: { min: number; max: number } }) {
  const range = scale.max - scale.min || 1
  const value = bar.value ?? 0
  const share = (part: number) => `calc((100% - var(--room)) * ${(part / range).toFixed(4)})`
  return (
    <p className="flex h-6 items-center">
      <span
        aria-hidden="true"
        className={`h-4 shrink-0 ${value < 0 ? 'rounded-l' : 'rounded-r'} ${bar.tone === 'prior' ? 'bg-prior' : 'bg-pine'}`}
        style={{ marginLeft: share(Math.min(value, 0) - scale.min), width: share(Math.abs(value)) }}
      />
      {bar.name ? <span className="sr-only">{bar.name}: </span> : null}
      <span className="pl-2 whitespace-nowrap tabular-nums">{bar.text}</span>
      {bar.note ? (
        <span className="pl-2 text-note whitespace-nowrap text-ink-soft">{bar.note}</span>
      ) : null}
    </p>
  )
}
