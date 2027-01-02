/**
 * Contracts shared by the web app, the API and the agent.
 *
 * This package describes the data that goes from one part to another and how it is written
 * for people. It does not depend on a database, on HTTP or on the model, so any other
 * package can import it, including the one that runs in the browser.
 */
export * from './api.ts'
export * from './dataset.ts'
export * from './demo.ts'
export * from './dimensions.ts'
export * from './events.ts'
export * from './format.ts'
export * from './labels.ts'
export * from './metrics.ts'
export * from './stores.ts'
