import type { ApiError } from '@finance-copilot/contracts'

type Code = ApiError['error']['code']

const STATUS: Record<Code, number> = {
  invalid_request: 400,
  no_session: 401,
  not_found: 404,
  busy: 409,
  rate_limited: 429,
  live_unavailable: 503,
  internal: 500,
}

/** An error that the browser should receive as it is. Any other error becomes `internal`. */
export class HttpError extends Error {
  override name = 'HttpError'
  readonly code: Code
  readonly status: number
  readonly retryAfter: number | undefined

  constructor(code: Code, message: string, retryAfter?: number) {
    super(message)
    this.code = code
    this.status = STATUS[code]
    this.retryAfter = retryAfter
  }

  toBody(): ApiError {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.retryAfter !== undefined && { retry_after: this.retryAfter }),
      },
    }
  }
}
