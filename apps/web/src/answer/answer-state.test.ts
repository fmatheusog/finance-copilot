import type { AnswerEvent } from '@finance-copilot/contracts'
import { describe, expect, it } from 'vitest'
import { eventsOf } from '../testing/synthetic-answers.ts'
import { type Answer, type AnswerAction, answerReducer } from './answer-state.ts'

const asked: AnswerAction = { type: 'asked', question: 'How much?', language: 'en', sample: null }

const play = (events: AnswerEvent[], start: Answer | null = answerReducer(null, asked)) =>
  events.reduce((answer, event) => answerReducer(answer, { type: 'received', event }), start)

describe('answerReducer', () => {
  it('builds an answer from its events', () => {
    const answer = play(eventsOf('card-drop-en'))
    expect(answer).toMatchObject({ phase: 'done', failure: null, origin: { store: 'aurora' } })
    expect(answer?.steps.map(({ id, status }) => [id, status])).toEqual([
      ['r1', 'finished'],
      ['r2', 'finished'],
    ])
    expect(answer?.text?.outcome).toBe('answered')
  })

  it('shows a refused query that never started, and one that took too long', () => {
    const answer = play(eventsOf('step-limit'))
    expect(answer?.steps).toMatchObject([
      { id: 'r1', status: 'refused', request: null },
      { id: 'r2', status: 'timeout', request: { tool: 'query_metric' } },
      { id: 'r3', status: 'finished' },
    ])
    expect(answer).toMatchObject({ phase: 'done', text: null, noText: 'step_limit' })
  })

  it('keeps the steps that arrived before a failure', () => {
    const partial = play(eventsOf('card-drop-en').slice(0, 3))
    const answer = answerReducer(partial, { type: 'failed', failure: { code: 'connection_lost' } })
    expect(answer).toMatchObject({ phase: 'failed', failure: { code: 'connection_lost' } })
    expect(answer?.steps).toHaveLength(1)
  })

  it('ignores what arrives after the visitor stopped the answer', () => {
    const stopped = answerReducer(play([]), { type: 'stopped' })
    expect(play(eventsOf('card-drop-en'), stopped)).toBe(stopped)
  })

  it('starts each question from nothing', () => {
    const first = play(eventsOf('card-drop-en'))
    const second = answerReducer(first, asked)
    expect(second).toMatchObject({ phase: 'running', steps: [], text: null, origin: null })
    expect(second?.run).not.toBe(first?.run)
  })
})
