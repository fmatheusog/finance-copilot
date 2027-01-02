/**
 * The interface between the agent and a language model (ADR 0005).
 *
 * The agent only knows these types. Gemini, recorded answers and the scripts used in tests
 * are different implementations, so the loop that is tested is the same one that runs live.
 */

/** A tool the model can call, described with JSON Schema. */
export interface ToolDescription {
  name: string
  description: string
  parameters: object
}

/** A call chosen by the model. The arguments are untrusted until they are validated. */
export interface ToolCall {
  id: string
  name: string
  arguments: unknown
}

/** One answer of the model. */
export interface ModelTurn {
  toolCalls: ToolCall[]
  usage: { inputTokens: number; outputTokens: number }
  /**
   * Content that only the provider understands and that must go back unchanged in the next
   * request. Gemini uses it to continue its own reasoning between tool calls.
   */
  payload: unknown
}

/** The conversation about one question, in order. */
export type HistoryItem =
  | { role: 'user'; text: string }
  | { role: 'model'; turn: ModelTurn }
  | { role: 'tools'; results: { id: string; name: string; result: object }[] }

export interface ModelRequest {
  system: string
  tools: readonly ToolDescription[]
  history: readonly HistoryItem[]
}

export interface ModelProvider {
  /** Exact model name, shown to the visitor and stored with every recording. */
  readonly model: string
  next(request: ModelRequest, signal?: AbortSignal): Promise<ModelTurn>
}

/** A failure of the provider that the visitor should know about. */
export class ProviderError extends Error {
  override name = 'ProviderError'
  readonly code: 'quota_exhausted' | 'model_unavailable'

  constructor(code: ProviderError['code'], message: string, options?: ErrorOptions) {
    super(message, options)
    this.code = code
  }
}
