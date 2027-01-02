import { join } from 'node:path'
import fastifyStatic from '@fastify/static'
import type { App } from './app.ts'

/**
 * What the page may load. Everything comes from this server, so a script or an image
 * address that got into a text would still not load. `frame-ancestors` keeps other sites
 * from showing the page inside theirs.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

/** Serves the built web app, so that the page and the API have the same address. */
export async function registerWebApp(app: App, directory: string): Promise<void> {
  const assets = join(directory, 'assets')
  await app.register(fastifyStatic, {
    root: directory,
    cacheControl: false,
    setHeaders(reply, path) {
      reply.header('content-security-policy', CONTENT_SECURITY_POLICY)
      reply.header('x-content-type-options', 'nosniff')
      reply.header('referrer-policy', 'no-referrer')
      // The names of these files change with their content, so they never become old. The
      // page itself must be checked each time, or it would keep asking for files of the
      // previous version.
      const lasting = path.startsWith(assets)
      reply.header('cache-control', lasting ? 'public, max-age=31536000, immutable' : 'no-cache')
    },
  })
}
