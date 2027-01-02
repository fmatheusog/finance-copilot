/** Starts the API. Everything that depends on the environment is decided here. */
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
  samples: await loadSamples(new URL('../../../packages/evals/recordings', import.meta.url)),
  limits: new UsageLimits(),
  logger: true,
})

// Docker sends SIGTERM to stop a container. Answers in progress can end, and the
// connections to the database are closed in order.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close()
    await Promise.all([db.destroy(), audit.destroy()])
  })
}

await app.listen({ host: config.host, port: config.port })
