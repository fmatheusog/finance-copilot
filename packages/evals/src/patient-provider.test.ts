import { type ModelProvider, ProviderError } from '@finance-copilot/agent'
import { expect, it } from 'vitest'
import { patientProvider } from './patient-provider.ts'

const turn = { toolCalls: [], usage: { inputTokens: 0, outputTokens: 0 }, payload: null }
const request = { system: '', tools: [], history: [] }

/** A provider that follows a list of results, with a clock that only moves in the pauses. */
function setup(results: (Error | 'ok')[], callsPerMinute = 100) {
  const clock = { now: 0 }
  const pauses: number[] = []
  let calls = 0
  const provider: ModelProvider = {
    model: 'test',
    async next() {
      const result = results[calls++]
      if (result instanceof Error) throw result
      return turn
    },
  }
  const patient = patientProvider(provider, {
    callsPerMinute,
    retryPauses: [10, 20],
    now: () => clock.now,
    sleep: async (milliseconds) => {
      pauses.push(milliseconds)
      clock.now += milliseconds
    },
  })
  return { patient, pauses, clock, count: () => calls }
}

const quota = new ProviderError('quota_exhausted', 'No quota')

it('waits for the rest of the minute after too many calls', async () => {
  const { patient, pauses, clock } = setup(['ok', 'ok', 'ok'], 2)
  await patient.next(request)
  clock.now = 15_000
  await patient.next(request)
  await patient.next(request)
  expect(pauses).toEqual([45_000])
  expect(patient.waited).toBe(45_000)
})

it('tries again after an error of the provider, and then gives up', async () => {
  const recovered = setup([quota, 'ok'])
  expect(await recovered.patient.next(request)).toEqual(turn)
  expect(recovered.pauses).toEqual([10])

  const ended = setup([quota, quota, quota])
  await expect(ended.patient.next(request)).rejects.toBe(quota)
  expect(ended.pauses).toEqual([10, 20])
})

// Repeating our own mistake would spend quota and hide it.
it('does not repeat any other error', async () => {
  const { patient, count } = setup([new Error('bug')])
  await expect(patient.next(request)).rejects.toThrow('bug')
  expect(count()).toBe(1)
})
