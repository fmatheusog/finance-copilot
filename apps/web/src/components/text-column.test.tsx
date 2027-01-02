import { act, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { TextColumn } from './text-column.tsx'

/** Renders the column and gives it a size, which jsdom does not calculate. */
function renderColumn() {
  let resized = () => {}
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  render(<TextColumn>Text</TextColumn>)
  return (content: number, visible: number) => {
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(content)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(visible)
    act(() => resized())
  }
}

it('can be scrolled with the keyboard only while the text does not fit', () => {
  const resize = renderColumn()
  resize(1200, 800)
  expect(screen.getByRole('region', { name: 'Queries and text of the answer' })).toHaveAttribute(
    'tabindex',
    '0',
  )
  resize(600, 800)
  expect(screen.queryByRole('region')).not.toBeInTheDocument()
  expect(screen.getByText('Text').parentElement).not.toHaveAttribute('tabindex')
})
