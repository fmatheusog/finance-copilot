import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { App } from './app.tsx'
import { expectNoAccessibilityProblems } from './testing/accessibility.ts'
import { createFakeSource } from './testing/fake-source.ts'

describe('preferences', () => {
  it('starts in the language of the browser', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-FR', 'pt-BR', 'en'])
    render(<App source={createFakeSource().source} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('cada número')
    expect(document.documentElement).toHaveAttribute('lang', 'pt-BR')
  })

  it('remembers the chosen language', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App source={createFakeSource().source} />)
    await user.click(screen.getByRole('button', { name: 'PT: Português' }))
    unmount()
    render(<App source={createFakeSource().source} />)
    expect(screen.getByRole('button', { name: 'PT: Português' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('switches the theme, and follows the system again when switched back', async () => {
    const user = userEvent.setup()
    render(<App source={createFakeSource().source} />)
    await user.click(screen.getByRole('button', { name: 'Switch to the dark theme' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('finance-copilot.theme')).toBe('dark')

    await user.click(screen.getByRole('button', { name: 'Switch to the light theme' }))
    expect(document.documentElement).not.toHaveAttribute('data-theme')
    expect(localStorage.getItem('finance-copilot.theme')).toBeNull()
  })
})

it('says who made the project and where its code is', () => {
  render(<App source={createFakeSource().source} />)
  const footer = within(screen.getByRole('contentinfo'))
  expect(footer.getByText(/Portfolio project by Felipe Mori/)).toBeVisible()
  expect(footer.getByRole('link', { name: 'Source code on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/fmatheusog/finance-copilot',
  )
})

it('shows a real number with a part of its query', () => {
  render(<App source={createFakeSource().source} />)
  const [example] = screen.getAllByRole('figure')
  expect(example).toHaveTextContent('Gross revenue was R$168,486.58 r1 in May 2026.')
  expect(example).toHaveTextContent('WHERE p.paid_on BETWEEN $1 AND $2')
  expect(example).toHaveTextContent('$1 = 2026-05-01')
})

it('shows the fixed date that the data treats as today', () => {
  render(<App source={createFakeSource().source} />)
  expect(screen.getByText('Dec 31, 2026')).toBeVisible()
})

it('has no accessibility problems', async () => {
  render(<App source={createFakeSource().source} />)
  await expectNoAccessibilityProblems()
})
