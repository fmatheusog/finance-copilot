/** Starts the API. Everything that depends on the environment is decided here. */
import { join } from 'node:path'
import { createGeminiProvider } from '@finance-copilot/agent'
import { connect, databaseUrl } from '@finance-copilot/db'
import { buildApp } from './app.ts'
import { readConfig } from './config.ts'
import { loadSamples } from './samples.ts'
import { UsageLimits } from './usage-limits.ts'

const config = readConfig(process.env)
const db = connect(databaseUrl('query'))
const audit = connect(databaseUrl('audit'), { maxConnections: 2 })

const app = await buildApp({
  config,
  db,
  audit,
  liveProvider: config.geminiApiKey ? createGeminiProvider(config.geminiApiKey) : null,
  samples: await loadSamples(join(import.meta.dirname, '../../../packages/evals/recordings')),
  limits: new UsageLimits(),
  logger: true,
})

/**
 * Stops accepting requests, waits for the answers in progress and then closes the database.
 *
 * Docker sends SIGTERM to stop a container, and gives up waiting after the time set in
 * `stop_grace_period`. Ctrl+C in a terminal sends SIGINT.
 */
async function stop(): Promise<void> {
  await app.close()
  await Promise.all([db.destroy(), audit.destroy()])
}
let stopping = false
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    // Both can arrive, and the database can only be closed once.
    if (stopping) return
    stopping = true
    stop().catch((error: unknown) => {
      app.log.error({ err: error }, 'The server did not stop cleanly')
      process.exit(1)
    })
  })
}

await app.listen({ host: config.host, port: config.port })
