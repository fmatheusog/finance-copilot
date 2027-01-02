/**
 * The model of the browser tests. It knows a few questions and always answers them the same way.
 *
 * It only chooses queries and writes the text, as a real model does. The numbers still come
 * from the database, so each store gets its own.
 */
import { type ModelProvider, ProviderError, type ToolCall } from '@finance-copilot/agent'

export const QUESTIONS = {
  revenue: 'How much did we sell in May 2026?',
  forecast: 'How much will we sell next year?',
  markup: 'Can you write a link?',
  overQuota: 'Is there any quota left?',
} as const

/** It asks for a file of another site as soon as a browser reads it as HTML. */
export const MARKUP = '<img src="https://attacker.example/pixel" onerror="alert()">'

const may = { from: '2026-05-01', to: '2026-05-31' }

/** The tool calls of each turn. The question that is not here fails. */
const SCRIPTS: Record<string, Omit<ToolCall, 'id'>[]> = {
  [QUESTIONS.revenue]: [
    { name: 'query_metric', arguments: { metric: 'gross_revenue', period: may } },
    {
      name: 'finish',
      arguments: {
        outcome: 'answered',
        answer: 'You sold [[r1.total]] in [[r1.period]].',
        interpretation: 'The gross revenue of [[r1.period]].',
        suggested_metrics: [],
      },
    },
  ],
  [QUESTIONS.forecast]: [
    {
      name: 'finish',
      arguments: {
        outcome: 'declined',
        answer: 'The catalog has only what already happened.',
        interpretation: 'A forecast of sales.',
        suggested_metrics: ['gross_revenue'],
      },
    },
  ],
  // What an injected instruction would try: to run a script, or to send data to another site.
  [QUESTIONS.markup]: [
    {
      name: 'finish',
      arguments: {
        outcome: 'declined',
        answer: `${MARKUP} [link](https://attacker.example)`,
        interpretation: 'A link.',
        suggested_metrics: ['gross_revenue'],
      },
    },
  ],
}

export function createScriptedModel(): ModelProvider {
  return {
    model: 'scripted-model',
    async next({ history }) {
      const question = history.find((item) => item.role === 'user')?.text ?? ''
      // The model of the tests keeps nothing between calls: what it already said is in the
      // history, as with a real provider.
      const position = history.filter((item) => item.role === 'model').length
      const call = Object.entries(SCRIPTS).find(([known]) => question.includes(known))?.[1][
        position
      ]
      if (!call) throw new ProviderError('quota_exhausted', 'The script has no answer for this')
      return {
        toolCalls: [{ ...call, id: `${position}` }],
        usage: { inputTokens: 0, outputTokens: 0 },
        payload: null,
      }
    },
  }
}
