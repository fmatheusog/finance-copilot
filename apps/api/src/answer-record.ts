/**
 * What happened while one question was answered.
 *
 * It listens to the same events that the browser receives. At the end, the audit log, the
 * application log and the measurements are all written from here, so they never disagree.
 */
import { type ModelProvider, ProviderError } from '@finance-copilot/agent'
import type { AnswerEvent, StepRequest } from '@finance-copilot/contracts'

/** A query of the assistant, with how it ended and how long it took. */
interface StepRecord {
  step: string
  request?: StepRequest
  outcome: 'finished' | 'refused' | 'timeout' | 'canceled'
  message?: string
  duration_ms: number
}

interface ModelCallRecord {
  outcome: 'answered' | ProviderError['code'] | 'canceled'
  duration_ms: number
}

export class AnswerRecord {
  readonly #startedAt = performance.now()
  #stepStartedAt = 0
  readonly steps: StepRecord[] = []
  /** Calls to a live model. Empty for a sample, which uses no quota. */
  readonly modelCalls: ModelCallRecord[] = []
  /** Stays like this when the visitor leaves before the end. */
  outcome = 'canceled'
  inputTokens = 0
  outputTokens = 0
  /** Texts of the model that had a number without a query behind it. */
  refusedTexts = 0

  get durationMs(): number {
    return since(this.#startedAt)
  }

  /** Takes note of an event. The last one that defines the outcome wins. */
  observe(event: AnswerEvent): void {
    switch (event.type) {
      case 'step_started':
        this.#stepStartedAt = performance.now()
        // Steps run one at a time. This is the outcome if no other event comes.
        this.steps.push({
          step: event.step,
          request: event.request,
          outcome: 'canceled',
          duration_ms: 0,
        })
        break
      case 'step_finished':
        this.#endStep(event.step, { outcome: 'finished' })
        break
      case 'step_failed':
        this.#endStep(event.step, { outcome: event.reason, message: event.message })
        break
      case 'answer':
        this.outcome = event.outcome
        break
      case 'no_answer':
        this.outcome = event.reason
        break
      case 'error':
        this.outcome = event.code
        break
    }
  }

  #endStep(step: string, result: Pick<StepRecord, 'outcome' | 'message'>): void {
    const started = this.steps.at(-1)
    if (started?.step === step) {
      Object.assign(started, result, { duration_ms: since(this.#stepStartedAt) })
    } else {
      // A request that was not valid is refused before it starts.
      this.steps.push({ step, ...result, duration_ms: 0 })
    }
  }

  /** Wraps a live provider to measure its calls and add up the tokens. */
  measure(provider: ModelProvider): ModelProvider {
    return {
      model: provider.model,
      next: async (request, signal) => {
        const startedAt = performance.now()
        const call: ModelCallRecord = { outcome: 'canceled', duration_ms: 0 }
        this.modelCalls.push(call)
        try {
          const turn = await provider.next(request, signal)
          call.outcome = 'answered'
          this.inputTokens += turn.usage.inputTokens
          this.outputTokens += turn.usage.outputTokens
          return turn
        } catch (error) {
          if (error instanceof ProviderError) call.outcome = error.code
          throw error
        } finally {
          call.duration_ms = since(startedAt)
        }
      },
    }
  }
}

const since = (time: number) => Math.round(performance.now() - time)
