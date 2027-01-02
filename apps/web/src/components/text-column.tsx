import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useTexts } from '../i18n/language.tsx'

/**
 * The side of the sheet with the steps and the text. On large screens it stays in place while
 * the results scroll, so that a number and its evidence are visible together.
 *
 * It is never taller than the window: a long text scrolls inside it. Only staying in place
 * would leave the end of the text below the screen until the last result.
 */
export function TextColumn({ children }: { children: ReactNode }) {
  const { texts } = useTexts()
  const column = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)

  // The column changes with the window, and its content with each event of the answer.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const element = column.current
      if (element) setScrolls(element.scrollHeight > element.clientHeight)
    })
    if (column.current) observer.observe(column.current)
    if (content.current) observer.observe(content.current)
    return () => observer.disconnect()
  }, [])

  // The keyboard only scrolls what can have the focus. When everything fits there is nothing
  // to scroll, and one more stop would only be in the way.
  const reachable = scrolls
    ? { role: 'region', 'aria-label': texts.answer.column, tabIndex: 0 }
    : undefined
  return (
    // The padding keeps the marks of the numbers and of the focus inside the scrolled area.
    <div
      ref={column}
      {...reachable}
      className="self-start lg:sticky lg:top-4 lg:-m-4 lg:max-h-[calc(100svh-2rem)] lg:overflow-y-auto lg:p-4"
    >
      <div ref={content} className="grid grid-cols-1 content-start gap-6">
        {children}
      </div>
    </div>
  )
}
