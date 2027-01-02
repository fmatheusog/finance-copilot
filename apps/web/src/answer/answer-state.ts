/**
 * The answer on screen, built from its events.
 *
 * The page keeps no other copy of the answer. Since this is a pure function, each
 * situation, including the rare ones, can be tested with a list of events.
 */
import type {
  AnswerEvent,
  ComparisonResult,
  Language,
  MetricResult,
  Sample,
  StepRequest,
} from '@finance-copilot/contracts'
import type { Failure } from '../answer-source/answer-source.ts'

type EventOf<Type extends AnswerEvent['type']> = Extract<AnswerEvent, { type: Type }>

/** A query of the agent. A refused one may have no request, because it was not valid. */
export interface Step {
  id: string
  request: StepRequest | null
  status: 'running' | 'finished' | EventOf<'step_failed'>['reason']
  result: MetricResult | ComparisonResult | null
}

export interface Answer {
  /** Number of the question since the page opened. It tells two equal questions apart. */
  run: number
  phase: 'running' | 'done' | 'stopped' | 'failed'
  question: string
  language: Language
  /** The sample that the visitor picked, or null when they wrote the question. */
  sample: Sample | null
  /** Who answers, and when it was recorded. Null until the answer starts. */
  origin: EventOf<'started'> | null
  steps: Step[]
  text: EventOf<'answer'> | null
  /** Why there is data but no text. */
  noText: EventOf<'no_answer'>['reason'] | null
  failure: Failure | null
}

export type AnswerAction =
  | { type: 'asked'; question: string; language: Language; sample: Sample | null }
  | { type: 'received'; event: AnswerEvent }
  | { type: 'failed'; failure: Failure }
  | { type: 'stopped' }
  /** The store changed, and nothing of the previous one can stay on screen. */
  | { type: 'cleared' }

export function answerReducer(answer: Answer | null, action: AnswerAction): Answer | null {
  if (action.type === 'asked') {
    return {
      run: (answer?.run ?? 0) + 1,
      phase: 'running',
      question: action.question,
      language: action.language,
      sample: action.sample,
      origin: null,
      steps: [],
      text: null,
      noText: null,
      failure: null,
    }
  }
  if (action.type === 'cleared') return null
  // Something that arrives late cannot change an answer that already ended.
  if (answer?.phase !== 'running') return answer

  switch (action.type) {
    case 'received':
      return receive(answer, action.event)
    case 'failed':
      return { ...answer, phase: 'failed', failure: action.failure }
    case 'stopped':
      return { ...answer, phase: 'stopped' }
  }
}

function receive(answer: Answer, event: AnswerEvent): Answer {
  switch (event.type) {
    case 'started':
      return { ...answer, origin: event, question: event.question, language: event.language }
    case 'step_started':
      return withStep(answer, event.step, { request: event.request, status: 'running' })
    case 'step_finished':
      return withStep(answer, event.step, { result: event.result, status: 'finished' })
    case 'step_failed':
      return withStep(answer, event.step, { status: event.reason })
    case 'answer':
      return { ...answer, text: event }
    case 'no_answer':
      return { ...answer, noText: event.reason }
    case 'done':
      return { ...answer, phase: 'done' }
    case 'error':
      return { ...answer, phase: 'failed', failure: { code: event.code } }
  }
}

/** Changes a step, or adds it when this is the first event about it. */
function withStep(answer: Answer, id: string, change: Partial<Step>): Answer {
  const known = answer.steps.some((step) => step.id === id)
  const steps: Step[] = known
    ? answer.steps
    : [...answer.steps, { id, request: null, status: 'running', result: null }]
  return {
    ...answer,
    steps: steps.map((step) => (step.id === id ? { ...step, ...change } : step)),
  }
}
