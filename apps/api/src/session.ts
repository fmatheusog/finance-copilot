/**
 * The session: a signed cookie with the chosen store (ADR 0009).
 *
 * This is the only source of the store for every question. The signature prevents changes
 * to the cookie, but it is not a login: any visitor can ask for any store.
 */
import { randomUUID } from 'node:crypto'
import { isStoreId, type StoreId } from '@finance-copilot/contracts'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { HttpError } from './errors.ts'

const COOKIE = 'finance_copilot_session'

export interface Session {
  /** Identifies the browser for the usage limits. Stays the same when the store changes. */
  id: string
  store: StoreId
}

export function startSession(request: FastifyRequest, reply: FastifyReply, store: StoreId): void {
  const id = findSession(request)?.id ?? randomUUID()
  reply.setCookie(COOKIE, `${id}.${store}`, {
    signed: true,
    // Scripts of the page cannot read it, and other sites cannot make the browser send it.
    httpOnly: true,
    sameSite: 'strict',
    path: '/api',
    // `secure` is not set because the system is only reached at the machine's own address,
    // where there is no HTTPS.
  })
}

/** Returns the session or refuses the request. */
export function requireSession(request: FastifyRequest): Session {
  const session = findSession(request)
  if (!session) throw new HttpError('no_session', 'Choose a store first')
  return session
}

function findSession(request: FastifyRequest): Session | undefined {
  const cookie = request.cookies[COOKIE]
  if (!cookie) return undefined
  const { valid, value } = request.unsignCookie(cookie)
  if (!valid || !value) return undefined
  const [id, store] = value.split('.')
  // The signature proves that we wrote it, but an older version may have had other stores.
  return id && isStoreId(store) ? { id, store } : undefined
}
