/**
 * Choices remembered in the browser: the theme and the language.
 *
 * A browser can refuse access to the storage, for example in private windows. The page
 * then works with its defaults, because a preference is never worth an error.
 */
const PREFIX = 'finance-copilot.'

export function readPreference(name: string): string | null {
  try {
    return localStorage.getItem(PREFIX + name)
  } catch {
    return null
  }
}

/** Remembers a choice. Null forgets it, and the page goes back to what the system says. */
export function writePreference(name: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(PREFIX + name)
    else localStorage.setItem(PREFIX + name, value)
  } catch {
    // The choice is valid until the page closes.
  }
}
