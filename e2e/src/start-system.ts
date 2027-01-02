/**
 * Starts the API for the browser tests, with the real database and samples.
 *
 * It is `server.ts` of the API with one difference: a script takes the place of the model. The
 * tests cost nothing, always get the same answer and can cause a failure of the provider.
 */
import { join } from 'node:path'
import type { ModelProvider } from '@finance-copilot/agent'
import { buildApp } from '@finance-copilot/api'
import { loadSamples } from '@finance-copilot/api/samples'
import { UsageLimits } from '@finance-copilot/api/usage-limits'
import { connect, databaseUrl } from '@finance-copilot/db'
import { SYSTEM, SYSTEM_WITHOUT_MODEL } from '../addresses.ts'
import { createScriptedModel } from './scripted-model.ts'

const ROOT = join(import.meta.dirname, '../..')
const samples = await loadSamples(join(ROOT, 'packages/evals/recordings'))
const db = connect(databaseUrl('query'))
const audit = connect(databaseUrl('audit'), { maxConnections: 2 })

async function start(port: number, liveProvider: ModelProvider | null): Promise<void> {
  const app = await buildApp({
    config: {
      sessionSecret: 'secret-used-only-by-the-browser-tests',
      allowedHosts: ['localhost'],
      webDirectory: join(ROOT, 'apps/web/dist'),
    },
    db,
    audit,
    liveProvider,
    samples,
    limits: new UsageLimits(),
  })
  await app.listen({ host: '127.0.0.1', port })
}

await start(SYSTEM_WITHOUT_MODEL.port, null)
// The last one, because the tests begin when it answers.
await start(SYSTEM.port, createScriptedModel())
