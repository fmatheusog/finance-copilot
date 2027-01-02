/**
 * Applies the remembered theme before the page is painted.
 *
 * It is a separate file, and not a script inside the HTML, so that the page also works with
 * a content security policy that refuses inline scripts. The key is the one in
 * `src/preferences/theme.ts`.
 */
try {
  const theme = localStorage.getItem('finance-copilot.theme')
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme
} catch {
  // Storage is blocked: the page follows the system.
}
