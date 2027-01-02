/**
 * Where each version of the product runs during the tests. The ports are not the ones of the
 * local system, so both can run at the same time.
 */
export const SYSTEM = { port: 4136, url: 'http://localhost:4136' }
export const SYSTEM_WITHOUT_MODEL = { port: 4137, url: 'http://localhost:4137' }
/** The demo is in a folder, as on GitHub Pages. */
export const DEMO = { port: 4138, url: 'http://localhost:4138/finance-copilot/' }
