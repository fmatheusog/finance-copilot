/** Light and dark themes. The colors are in `styles/index.css`. */
import { useState, useSyncExternalStore } from 'react'
import { readPreference, writePreference } from './storage.ts'

export type Theme = 'light' | 'dark'

const darkSystem = () => matchMedia('(prefers-color-scheme: dark)')

function onSystemThemeChange(notify: () => void): () => void {
  const query = darkSystem()
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

/**
 * The theme on screen and a function to switch it.
 *
 * Only a choice that differs from the system is remembered. Switching back to the theme of
 * the system returns to following it, which avoids a third option called "automatic".
 */
export function useTheme(): [Theme, () => void] {
  const system: Theme = useSyncExternalStore(onSystemThemeChange, () => darkSystem().matches)
    ? 'dark'
    : 'light'
  const [chosen, setChosen] = useState<Theme | null>(() => {
    const stored = readPreference('theme')
    return stored === 'light' || stored === 'dark' ? stored : null
  })
  const theme = chosen ?? system

  function switchTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    const choice = next === system ? null : next
    setChosen(choice)
    writePreference('theme', choice)
    if (choice) document.documentElement.dataset.theme = choice
    else delete document.documentElement.dataset.theme
  }

  return [theme, switchTheme]
}
