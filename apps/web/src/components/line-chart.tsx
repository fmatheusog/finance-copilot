/**
 * A line, for values along time.
 *
 * The SVG has only the line, stretched to the available width. The texts are HTML over it,
 * so they never stretch and no code has to measure the screen.
 */
import { type PointerEvent, useState } from 'react'
import { useTexts } from '../i18n/language.tsx'
import { createScale, linePath } from './line-geometry.ts'

export interface LinePoint {
  key: string
  name: string
  value: number | null
  text: string
  /** How many attempts or orders are behind a ratio. */
  note?: string | undefined
}

interface LineChartProps {
  points: LinePoint[]
  /** Sums start at zero. A rate would become a flat line, so it uses only its own range. */
  fromZero: boolean
  formatTick: (value: number) => string
  /** Key of the point that the visitor opened from the text. */
  opened: string | null
}

export function LineChart({ points, fromZero, formatTick, opened }: LineChartProps) {
  const { texts } = useTexts()
  const last = points.length - 1
  const openedIndex = points.findIndex((point) => point.key === opened)
  const [index, setIndex] = useState(openedIndex >= 0 ? openedIndex : last)
  const scale = createScale(
    points.map((point) => point.value),
    fromZero,
  )
  const point = points[index]
  const x = (index / last) * 100

  /** The pointer does not need to touch the line: the nearest date is enough. */
  function followPointer(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const position = Math.round(((event.clientX - left) / width) * last)
    setIndex(Math.min(Math.max(position, 0), last))
  }

  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-3" aria-hidden="true">
        <span className={point?.key === opened ? 'highlight' : ''}>{point?.name}</span>
        <strong className="tabular-nums">{point?.text}</strong>
        <span className="text-note text-ink-soft">{point?.note}</span>
      </p>
      <div className="mt-5 grid grid-cols-[auto_1fr] gap-x-3">
        <TickLabels labels={scale.ticks.map((tick) => [scale.y(tick), formatTick(tick)])} />
        <div
          onPointerMove={followPointer}
          className="relative h-56 rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-pine"
        >
          {scale.ticks.map((tick) => (
            <div
              key={tick}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-rule"
              style={{ top: `${scale.y(tick)}%` }}
            />
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible fill-none stroke-pine"
            aria-hidden="true"
          >
            <path
              d={linePath(
                points.map((item) => item.value),
                scale,
              )}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div
            aria-hidden="true"
            className="absolute inset-y-0 border-l border-control"
            style={{ left: `${x}%` }}
          />
          {point && point.value !== null ? (
            <div
              aria-hidden="true"
              className="absolute size-3 -translate-1/2 rounded-full bg-pine ring-2 ring-sheet"
              style={{ left: `${x}%`, top: `${scale.y(point.value)}%` }}
            />
          ) : null}
          {/* An invisible slider over the chart gives the same reading to the arrow keys, to
              touch and to screen readers, which announce the name and the value of the point. */}
          <input
            type="range"
            min={0}
            max={last}
            value={index}
            onChange={(event) => setIndex(event.target.valueAsNumber)}
            aria-label={texts.result.point}
            aria-valuetext={[point?.name, point?.text, point?.note].filter(Boolean).join(', ')}
            className="absolute inset-0 size-full cursor-crosshair touch-pan-y opacity-0"
          />
        </div>
        <p
          aria-hidden="true"
          className="col-start-2 mt-2 flex justify-between gap-4 text-note text-ink-soft font-stretch-condensed"
        >
          <span>{points[0]?.name}</span>
          <span>{points[last]?.name}</span>
        </p>
      </div>
    </div>
  )
}

/**
 * Values of the grid lines. The column is as wide as its longest label, which is also written
 * once, invisible, to make the browser reserve that space.
 */
function TickLabels({ labels }: { labels: [position: number, text: string][] }) {
  const longest = labels.reduce((long, [, text]) => (text.length > long.length ? text : long), '')
  return (
    <div
      aria-hidden="true"
      className="relative text-right text-note text-ink-soft tabular-nums font-stretch-condensed"
    >
      <span className="invisible">{longest}</span>
      {labels.map(([position, text]) => (
        <span
          key={text}
          className="absolute right-0 -translate-y-1/2"
          style={{ top: `${position}%` }}
        >
          {text}
        </span>
      ))}
    </div>
  )
}
