/**
 * Gemini as a model provider (ADR 0005).
 *
 * This is the only file that knows the format of Google's API.
 */
import {
  ApiError,
  type Content,
  FunctionCallingConfigMode,
  type GenerateContentConfig,
  GoogleGenAI,
  ThinkingLevel,
} from '@google/genai'
import {
  type HistoryItem,
  type ModelProvider,
  type ModelRequest,
  type ModelTurn,
  ProviderError,
} from '../provider.ts'

/**
 * The model is pinned. An alias such as `gemini-flash-latest` would change by itself and
 * make the evaluation describe a model that is no longer the one in use.
 *
 * Newer free models were tried in January 2027 and wrote better answers, but a call took
 * from 15 to 60 seconds or failed with "high demand". This one takes about one second.
 */
export const GEMINI_MODEL = 'gemini-3.5-flash-lite'

/** Settings that affect the answers. They are part of the evaluation fingerprint. */
export const GEMINI_SETTINGS = {
  temperature: 0,
  maxOutputTokens: 4096,
  thinkingLevel: ThinkingLevel.LOW,
} as const

/** Longest time for one call to the model, with its retries. */
const TIMEOUT_MS = 30_000

/** Replaced only in tests, and to try another model before adopting it. */
interface GeminiOptions {
  model?: string
  fetch?: typeof fetch
}

export function createGeminiProvider(
  apiKey: string,
  { model = GEMINI_MODEL, fetch }: GeminiOptions = {},
): ModelProvider {
  const client = new GoogleGenAI({
    apiKey,
    // Without this, a variable in the environment could send the calls to Vertex AI, which is
    // a paid service.
    vertexai: false,
    httpOptions: {
      ...(fetch && { fetch }),
      // Only failures of the server are repeated. Repeating a 429 would spend the quota that
      // has just ended.
      retryOptions: { attempts: 3, httpStatusCodes: [500, 502, 503, 504] },
    },
  })

  return {
    model,
    async next(request, signal) {
      // The time limit of the SDK starts again in each retry. This one covers all of them.
      const timeLimit = AbortSignal.timeout(TIMEOUT_MS)
      const parameters = {
        model,
        contents: request.history.map(toContent),
        config: toConfig(request, signal ? AbortSignal.any([signal, timeLimit]) : timeLimit),
      }
      // Only the call is inside. A mistake in our own conversion must not look like an outage.
      const response = await client.models.generateContent(parameters).catch((error: unknown) => {
        signal?.throwIfAborted()
        throw timeLimit.aborted
          ? new ProviderError('model_unavailable', 'Gemini took too long to answer')
          : toProviderError(error)
      })

      const [candidate] = response.candidates ?? []
      // Happens when a filter blocks the answer. There is nothing to show or to continue.
      if (!candidate?.content) {
        const reason = response.promptFeedback?.blockReason ?? candidate?.finishReason
        throw new ProviderError('model_unavailable', `Gemini gave no content: ${reason}`)
      }
      return toTurn(candidate.content, response.usageMetadata)
    },
  }
}

function toConfig(request: ModelRequest, signal: AbortSignal): GenerateContentConfig {
  return {
    systemInstruction: request.system,
    temperature: GEMINI_SETTINGS.temperature,
    maxOutputTokens: GEMINI_SETTINGS.maxOutputTokens,
    thinkingConfig: { thinkingLevel: GEMINI_SETTINGS.thinkingLevel },
    tools: [
      {
        functionDeclarations: request.tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          parametersJsonSchema: tool.parameters,
        })),
      },
    ],
    // ANY makes the model always call a tool, so an answer can only end through `finish`.
    toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.ANY } },
    abortSignal: signal,
  }
}

/** Converts one item of the conversation to the format of Gemini. */
function toContent(item: HistoryItem): Content {
  switch (item.role) {
    case 'user':
      return { role: 'user', parts: [{ text: item.text }] }
    case 'model':
      // Sent back exactly as it came. It has signatures that Gemini requires in order to
      // continue, and rebuilding it from the tool calls would lose them.
      return item.turn.payload as Content
    case 'tools':
      return {
        role: 'user',
        parts: item.results.map(({ id, name, result }) => ({
          functionResponse: { id, name, response: result as Record<string, unknown> },
        })),
      }
  }
}

function toTurn(
  content: Content,
  usage: { promptTokenCount?: number; totalTokenCount?: number } | undefined,
): ModelTurn {
  const inputTokens = usage?.promptTokenCount ?? 0
  return {
    toolCalls: (content.parts ?? []).flatMap(({ functionCall }, index) =>
      functionCall
        ? [
            {
              id: functionCall.id ?? `call-${index}`,
              name: functionCall.name ?? '',
              arguments: functionCall.args ?? {},
            },
          ]
        : [],
    ),
    // Everything that is not input was generated, including the reasoning that is not shown.
    usage: { inputTokens, outputTokens: (usage?.totalTokenCount ?? inputTokens) - inputTokens },
    payload: content,
  }
}

/**
 * Turns any failure into one of the two that the visitor can understand.
 *
 * The original message is not kept, only a status or a code such as ENOTFOUND. Messages of
 * HTTP libraries can include headers and addresses, and this error ends up in the logs.
 */
function toProviderError(error: unknown): ProviderError {
  if (error instanceof ApiError) {
    return error.status === 429
      ? new ProviderError('quota_exhausted', 'Gemini refused the request: quota exhausted (429)')
      : new ProviderError('model_unavailable', `Gemini failed with status ${error.status}`)
  }
  return new ProviderError('model_unavailable', `Gemini could not be reached: ${codeOf(error)}`)
}

/** Finds the code of a network failure, which `fetch` hides inside the cause of its error. */
function codeOf(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown error'
  const { cause } = error
  return cause instanceof Error && 'code' in cause ? String(cause.code) : error.name
}
