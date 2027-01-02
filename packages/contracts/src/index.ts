/**
 * Contracts shared by the web app, the API and the agent.
 *
 * This package only describes data. It has no logic that depends on a database,
 * on HTTP or on the model, so that any other package can import it.
 */

export * from './dataset.ts'
export * from './dimensions.ts'
export * from './metrics.ts'
export * from './stores.ts'
