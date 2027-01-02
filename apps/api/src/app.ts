/**
 * Builds the API without starting it.
 *
 * Everything from outside, such as the databases and the model, is received as a
 * parameter. Tests use the real database with a scripted model, and no open port.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import cookie from '@fastify/cookie'
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox'
import type { ModelProvider, Recording } from '@finance-copilot/agent'
import { type Sample, SessionSchema, type Status } from '@finance-copilot/contracts'
import type { Database } from '@finance-copilot/db'
import { listStores } from '@finance-copilot/metrics'
import Fastify, {
  type FastifyBaseLogger,
  type FastifyInstance,
  type FastifyServerOptions,
  type RawServerDefault,
} from 'fastify'
import type { Kysely } from 'kysely'
import type { Config } from './config.ts'
import { HttpError } from './errors.ts'
import { requireLocalPage } from './local-only.ts'
import { createMeasurements } from './measurements.ts'
import { registerAnswerRoutes } from './routes/answers.ts'
import { requireSession, startSession } from './session.ts'
import type { UsageLimits } from './usage-limits.ts'
import { registerWebApp } from './web-app.ts'

/** Fastify with request types taken from the TypeBox schemas. */
export type App = FastifyInstance<
  RawServerDefault,
  IncomingMessage,
  ServerResponse,
  FastifyBaseLogger,
  TypeBoxTypeProvider
>

export interface Dependencies {
  config: Pick<Config, 'sessionSecret' | 'allowedHosts' | 'webDirectory'>
  /** Connection with the query role. */
  db: Kysely<Database>
  /** Connection with the audit role. */
  audit: Kysely<Database>
  /** Null when there is no key. */
  liveProvider: ModelProvider | null
  samples: ReadonlyMap<string, Recording>
  limits: UsageLimits
  logger?: FastifyServerOptions['logger']
}

/** A question has at most 500 characters, so a larger body is a mistake or an attack. */
const MAX_BODY_BYTES = 8 * 1024

export async function buildApp(dependencies: Dependencies): Promise<App> {
  const { config, db, liveProvider, samples, logger = false } = dependencies
  const app = Fastify({
    logger,
    bodyLimit: MAX_BODY_BYTES,
    ajv: {
      customOptions: {
        // By default, unknown properties are removed in silence. Here they are refused, so a
        // request that tries to name a store fails instead of seeming to work.
        removeAdditional: false,
        coerceTypes: false,
      },
    },
  }).withTypeProvider<TypeBoxTypeProvider>()

  await app.register(cookie, { secret: config.sessionSecret })
  app.addHook('onRequest', requireLocalPage(config.allowedHosts))

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    const known = toHttpError(error)
    // Only unexpected errors are logged with details. The browser never receives them.
    if (known.code === 'internal') request.log.error({ err: error }, 'Request failed')
    return reply.code(known.status).send(known.toBody())
  })
  app.setNotFoundHandler((_request, reply) => {
    const error = new HttpError('not_found', 'There is nothing at this address')
    return reply.code(error.status).send(error.toBody())
  })

  // Used by the container to know when the system is ready, so it also checks the database.
  // It is called every few seconds, so a success is not worth a line in the log.
  app.get('/api/v1/health', { logLevel: 'warn' }, async () => {
    await listStores(db)
    return { status: 'ok' }
  })

  app.get('/api/v1/status', async (): Promise<Status> => {
    return { stores: await listStores(db), live_model: liveProvider?.model ?? null }
  })

  app.post('/api/v1/session', { schema: { body: SessionSchema } }, async (request, reply) => {
    startSession(request, reply, request.body.store)
    return reply.code(204).send()
  })

  app.get('/api/v1/samples', async (request): Promise<Sample[]> => {
    const session = requireSession(request)
    return [...samples.values()]
      .filter((sample) => sample.store === session.store)
      .map(({ id, store, language, question }) => ({ id, store, language, question }))
  })

  const measurements = createMeasurements()
  registerAnswerRoutes(app, dependencies, measurements)
  // Read by Prometheus, if there is one. Has no data of any store.
  app.get('/metrics', async (_request, reply) =>
    reply.type(measurements.registry.contentType).send(await measurements.registry.metrics()),
  )
  if (config.webDirectory) await registerWebApp(app, config.webDirectory)
  return app
}

/** Errors of Fastify itself, such as an invalid body, have a status below 500. */
function toHttpError(error: Error & { statusCode?: number }): HttpError {
  if (error instanceof HttpError) return error
  if (error.statusCode && error.statusCode < 500) {
    return new HttpError('invalid_request', error.message)
  }
  return new HttpError('internal', 'Something went wrong')
}
