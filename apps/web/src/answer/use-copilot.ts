/**
 * Everything that changes on the page: the stores, the samples and the answer.
 *
 * It connects the answer source to React. The components only receive values and call the
 * functions returned here.
 */
import type {
  AnswerEvent,
  Language,
  Question,
  Sample,
  Status,
  StoreId,
} from '@finance-copilot/contracts'
import { useEffect, useReducer, useRef, useState } from 'react'
import { type AnswerSource, type Failure, toFailure } from '../answer-source/answer-source.ts'
import { type Answer, answerReducer } from './answer-state.ts'
import { openAnswer } from './open-answer.ts'

/** Something that is read from the source before it can be shown. */
export type Loadable<Value> =
  { state: 'loading' } | { state: 'ready'; value: Value } | { state: 'failed'; failure: Failure }

/** Changes that the visitor did not ask for directly, and that the page explains. */
export type StoreNotice =
  /** The answer came from another store, chosen in another tab. */
  | { type: 'switched'; store: StoreId }
  /** The store changed while an answer was running. */
  | { type: 'canceled' }

const LOADING = { state: 'loading' } as const

export interface Copilot {
  status: Loadable<Status>
  store: StoreId | null
  samples: Loadable<Sample[]>
  answer: Answer | null
  notice: StoreNotice | null
  ask: (question: string, language: Language) => void
  askSample: (sample: Sample) => void
  /** Asks again what is on screen, when it failed. */
  repeat: () => void
  stop: () => void
  chooseStore: (store: StoreId) => void
  /** Each one reads again only what failed, and keeps the rest of the page as it is. */
  retryStatus: () => void
  retrySamples: () => void
}

export function useCopilot(source: AnswerSource): Copilot {
  const [status, setStatus] = useState<Loadable<Status>>(LOADING)
  const [chosen, setChosen] = useState<{ id: StoreId } | null>(null)
  const [samples, setSamples] = useState<Loadable<Sample[]>>(LOADING)
  const [notice, setNotice] = useState<StoreNotice | null>(null)
  const [answer, dispatch] = useReducer(answerReducer, null)
  const running = useRef<AbortController | null>(null)

  useEffect(() => load(() => source.status(), setStatus), [source])

  const firstStore = status.state === 'ready' ? status.value.stores[0] : undefined
  const selection = chosen ?? firstStore ?? null
  const current = selection?.id ?? null

  // It depends on the object, and not on the identifier inside it. Choosing the same store
  // again creates another object, and that is how the samples are read one more time.
  useEffect(() => {
    if (!selection) return
    return load(async () => {
      await source.selectStore(selection.id)
      return source.samples()
    }, setSamples)
  }, [source, selection])

  // Leaving the page cancels the work in the API too.
  useEffect(() => () => running.current?.abort(), [])

  /** Plays an answer. A new question takes the place of the one that is running. */
  async function play(
    { question, language }: Question,
    sample: Sample | null,
    open: (signal: AbortSignal) => AsyncIterable<AnswerEvent>,
  ) {
    running.current?.abort()
    const controller = new AbortController()
    running.current = controller
    setNotice(null)
    dispatch({ type: 'asked', question, language, sample })
    const renewSession = async () => {
      if (current) await source.selectStore(current)
    }
    try {
      for await (const event of openAnswer({ open, renewSession }, controller.signal)) {
        if (controller.signal.aborted) return
        if (event.type === 'started' && event.store !== current) {
          setChosen({ id: event.store })
          setNotice({ type: 'switched', store: event.store })
        }
        dispatch({ type: 'received', event })
      }
    } catch (error) {
      // After a cancellation the error is only its consequence.
      if (!controller.signal.aborted) dispatch({ type: 'failed', failure: toFailure(error) })
    }
  }

  const ask = (question: string, language: Language) =>
    void play({ question, language }, null, (signal) => source.ask({ question, language }, signal))

  const askSample = (sample: Sample) =>
    void play(sample, sample, async function* (signal) {
      // Another tab may have changed the store of the session, which would not have this
      // sample. A free question follows the session, but a sample belongs to one store.
      await source.selectStore(sample.store)
      yield* source.askSample(sample.id, signal)
    })

  return {
    status,
    store: current,
    samples,
    answer,
    notice,
    ask,
    askSample,
    repeat() {
      if (answer?.sample) askSample(answer.sample)
      else if (answer) ask(answer.question, answer.language)
    },
    stop() {
      running.current?.abort()
      dispatch({ type: 'stopped' })
    },
    chooseStore(next) {
      running.current?.abort()
      setNotice(answer?.phase === 'running' ? { type: 'canceled' } : null)
      dispatch({ type: 'cleared' })
      setChosen({ id: next })
    },
    retryStatus: () => void load(() => source.status(), setStatus),
    retrySamples() {
      if (current) setChosen({ id: current })
    },
  }
}

/**
 * Reads a value and stores it in a state. The returned function makes a late result be
 * ignored, for example the samples of a store that is no longer on screen.
 */
function load<Value>(
  read: () => Promise<Value>,
  set: (value: Loadable<Value>) => void,
): () => void {
  let wanted = true
  set(LOADING)
  read().then(
    (value) => wanted && set({ state: 'ready', value }),
    (error: unknown) => wanted && set({ state: 'failed', failure: toFailure(error) }),
  )
  return () => {
    wanted = false
  }
}
