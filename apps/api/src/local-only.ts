import type { FastifyRequest } from 'fastify'
import { HttpError } from './errors.ts'

/**
 * Refuses requests that other websites could make through the visitor's browser.
 *
 * The server only listens on this machine, but a page open in the same browser can still
 * send requests to it and spend the quota of the model. Two headers reveal that:
 *
 * - `Origin` has the address of the page that made the request.
 * - `Host` has the name used to reach the server. An attacker can point a name of their own
 *   to 127.0.0.1, and the browser would treat both as the same site.
 */
export function requireLocalPage(allowedHosts: readonly string[]) {
  return async (request: FastifyRequest): Promise<void> => {
    const { origin } = request.headers
    const allowed =
      allowedHosts.includes(request.hostname) &&
      (origin === undefined || allowedHosts.includes(hostnameOf(origin)))
    if (!allowed) throw new HttpError('invalid_request', 'This address is not allowed')
  }
}

/** Name in an address, or empty for values such as `null`, which browsers also send. */
const hostnameOf = (origin: string) => URL.parse(origin)?.hostname ?? ''
