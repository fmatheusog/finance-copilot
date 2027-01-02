/**
 * The conversion to and from the format of Gemini, with a fake network.
 *
 * Whether the real service accepts these requests is checked by the live evaluation.
 */
import { describe, expect, it, vi } from 'vitest'
import type { ModelRequest } from '../provider.ts'
import { TOOLS } from '../tools.ts'
import { createGeminiProvider, GEMINI_MODEL } from './gemini.ts'

const KEY = 'secret-key-for-test'
const request: ModelRequest = {
  system: 'rules',
  tools: TOOLS,
  history: [{ role: 'user', text: 'question' }],
}

/** Answers each request with the next response and keeps what was sent. */
function fakeNetwork(...responses: { status: number; body: unknown }[]) {
  const sent: { url: string; body: Record<string, never> }[] = []
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(url), body: JSON.parse(String(init?.body)) })
    const response = responses[Math.min(sent.length, responses.length) - 1]
    return Response.json(response?.body, { status: response?.status ?? 500 })
  }
  return { sent, provider: createGeminiProvider(KEY, { fetch }) }
}

// The signature is what Gemini needs to continue its reasoning.
const content = {
  role: 'model',
  parts: [
    { functionCall: { name: 'finish', args: { answer: 'x' } }, thoughtSignature: 'c2lnbmF0dXJl' },
  ],
}
const success = {
  status: 200,
  body: {
    candidates: [{ content }],
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20, totalTokenCount: 150 },
  },
}
const failure = (code: number) => ({ status: code, body: { error: { code, message: 'details' } } })

describe('Gemini provider', () => {
  it('reads tool calls and counts hidden reasoning as output', async () => {
    const { provider, sent } = fakeNetwork(success)
    const turn = await provider.next(request)
    expect(turn.toolCalls).toEqual([{ id: 'call-0', name: 'finish', arguments: { answer: 'x' } }])
    expect(turn.usage).toEqual({ inputTokens: 100, outputTokens: 50 })
    expect(sent[0]?.url).toContain(GEMINI_MODEL)
  })

  // Losing the signature makes Gemini refuse the next request of the same question.
  it('sends its own turns back unchanged, followed by the results', async () => {
    const { provider, sent } = fakeNetwork(success)
    const turn = await provider.next(request)
    await provider.next({
      ...request,
      history: [
        ...request.history,
        { role: 'model', turn },
        { role: 'tools', results: [{ id: 'call-0', name: 'finish', result: { error: 'no' } }] },
      ],
    })
    expect(sent[1]?.body).toMatchObject({
      contents: [
        { role: 'user' },
        content,
        { role: 'user', parts: [{ functionResponse: { response: { error: 'no' } } }] },
      ],
    })
  })

  it('does not repeat a request when the quota has ended', async () => {
    const { provider, sent } = fakeNetwork(failure(429))
    await expect(provider.next(request)).rejects.toMatchObject({ code: 'quota_exhausted' })
    expect(sent).toHaveLength(1)
  })

  it('repeats a request when the service fails', async () => {
    const { provider, sent } = fakeNetwork(failure(503), success)
    expect((await provider.next(request)).toolCalls).toHaveLength(1)
    expect(sent).toHaveLength(2)
  })

  it('keeps the code of a network failure, which says what to fix', async () => {
    const fetch = async () => {
      const cause = Object.assign(new Error('getaddrinfo'), { code: 'ENOTFOUND' })
      throw new TypeError('fetch failed', { cause })
    }
    await expect(createGeminiProvider(KEY, { fetch }).next(request)).rejects.toMatchObject({
      code: 'model_unavailable',
      message: 'Gemini could not be reached: ENOTFOUND',
    })
  })

  // Vertex AI is a paid service, and this variable may exist for another project.
  it('never uses Vertex AI, whatever the environment says', async () => {
    vi.stubEnv('GOOGLE_GENAI_USE_VERTEXAI', 'true')
    vi.stubEnv('GOOGLE_GENAI_USE_ENTERPRISE', 'true')
    const { provider, sent } = fakeNetwork(success)
    await provider.next(request)
    vi.unstubAllEnvs()
    expect(new URL(sent[0]?.url ?? '').hostname).toBe('generativelanguage.googleapis.com')
  })

  it('reports an answer blocked by a filter', async () => {
    const { provider } = fakeNetwork({
      status: 200,
      body: { promptFeedback: { blockReason: 'SAFETY' } },
    })
    await expect(provider.next(request)).rejects.toMatchObject({ code: 'model_unavailable' })
  })

  it('never includes the key or the original message in an error', async () => {
    const { provider } = fakeNetwork(failure(400))
    const error = await provider.next(request).catch((reason: Error) => reason)
    expect(error).toBeInstanceOf(Error)
    expect(String(error)).toBe('ProviderError: Gemini failed with status 400')
    expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain(KEY)
  })
})
