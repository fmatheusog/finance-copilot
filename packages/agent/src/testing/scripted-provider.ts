import type { ModelProvider, ModelRequest, ToolCall } from '../provider.ts'

/** A call in a script, without the identifier that a real provider would create. */
export type ScriptedCall = Omit<ToolCall, 'id'>

/**
 * A model that follows a script, for tests only.
 *
 * It can do what a well-behaved model never does, such as inventing a metric or asking for
 * another store. Recordings of a real model would not cover that (ADR 0007). After the last
 * turn of the script it repeats it, which also simulates a model that never stops.
 *
 * `requests` keeps what the agent sent, to check what the model was told. `signals` keeps
 * the cancellation signal of each call.
 */
export function scriptedProvider(
  turns: readonly (readonly ScriptedCall[] | Error)[],
): ModelProvider & { requests: ModelRequest[]; signals: (AbortSignal | undefined)[] } {
  const requests: ModelRequest[] = []
  const signals: (AbortSignal | undefined)[] = []
  return {
    model: 'scripted',
    requests,
    signals,
    async next(request, signal) {
      signals.push(signal)
      // The agent keeps adding to the same history, so the test needs a copy of this moment.
      requests.push({ ...request, history: [...request.history] })
      const turn = turns[Math.min(requests.length, turns.length) - 1]
      if (!turn) throw new Error('The script is empty')
      if (turn instanceof Error) throw turn
      return {
        toolCalls: turn.map((call, index) => ({ ...call, id: `${requests.length}-${index}` })),
        usage: { inputTokens: 0, outputTokens: 0 },
        payload: { turn: requests.length },
      }
    },
  }
}
