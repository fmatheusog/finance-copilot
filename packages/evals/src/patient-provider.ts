import { type ModelProvider, ProviderError } from '@finance-copilot/agent'

interface Patience {
  /** Calls allowed in any minute. */
  callsPerMinute: number
  /** Pauses before trying again, in milliseconds. After the last one, the error is final. */
  retryPauses: readonly number[]
  /** Replaced in tests. */
  now?: () => number
  sleep?: (milliseconds: number) => Promise<unknown>
}

const MINUTE = 60_000

/** Stays below the limit per minute that was observed in the free tier. */
export const FREE_TIER: Patience = {
  callsPerMinute: 10,
  // The quota per minute comes back in one minute. If three minutes are not enough, it is
  // the quota of the day that ended.
  retryPauses: [15_000, 65_000, 120_000],
}

/**
 * Wraps a provider to wait for the quota instead of failing.
 *
 * It is only for the evaluation, where nobody is waiting for the answer. Only errors of the
 * provider are repeated: a wrong answer is a result, and repeating it would hide it.
 * `waited` has the total time of the pauses, which do not belong to the measured duration.
 */
export function patientProvider(
  provider: ModelProvider,
  { callsPerMinute, retryPauses, now = Date.now, sleep = wait }: Patience,
): ModelProvider & { waited: number } {
  const calls: number[] = []

  const patient = {
    model: provider.model,
    waited: 0,
    async next(...parameters: Parameters<ModelProvider['next']>) {
      const pause = async (milliseconds: number) => {
        patient.waited += milliseconds
        await sleep(milliseconds)
      }
      for (let attempt = 0; ; attempt++) {
        // Waits until the oldest call of a full minute is no longer in that minute.
        const oldest = calls.at(-callsPerMinute)
        if (oldest !== undefined && oldest > now() - MINUTE) await pause(oldest + MINUTE - now())
        calls.push(now())
        try {
          return await provider.next(...parameters)
        } catch (error) {
          const next = retryPauses[attempt]
          if (!(error instanceof ProviderError) || next === undefined) throw error
          console.log(`     ${error.message}. Trying again in ${next / 1000} s`)
          await pause(next)
        }
      }
    },
  }
  return patient
}

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))
