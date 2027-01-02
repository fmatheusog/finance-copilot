import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Failure } from './answer-source/answer-source.ts'
import { AnswerSourceError } from './answer-source/answer-source.ts'
import { App } from './app.tsx'
import { expectNoAccessibilityProblems } from './testing/accessibility.ts'
import { createFakeSource } from './testing/fake-source.ts'
import { eventsOf } from './testing/synthetic-answers.ts'

const QUESTION = 'Which payment methods drove the change in revenue in March 2026?'

/** Opens the page and waits until the stores and the samples are there. */
async function open(options?: Parameters<typeof createFakeSource>[0]) {
  const fake = createFakeSource(options)
  const user = userEvent.setup()
  const { unmount } = render(<App source={fake.source} />)
  await screen.findByRole('button', { name: QUESTION })
  return {
    ...fake,
    user,
    unmount,
    send: (...events: Parameters<typeof fake.send>) => act(async () => fake.send(...events)),
    sendTo: (...late: Parameters<typeof fake.sendTo>) => act(async () => fake.sendTo(...late)),
  }
}

/** Opens the page and picks the first sample. */
async function openSample(options?: Parameters<typeof createFakeSource>[0]) {
  const page = await open(options)
  await page.user.click(screen.getByRole('button', { name: QUESTION }))
  return page
}

const announcement = () => screen.getAllByRole('status').at(-1)

describe('asking a question', () => {
  it('shows each step as it happens, and then the text', async () => {
    const { user, source, send } = await open()
    await user.type(screen.getByLabelText('Your question'), '  How much in March?  {Enter}')

    expect(source.ask).toHaveBeenCalledWith(
      { question: 'How much in March?', language: 'en' },
      expect.any(AbortSignal),
    )
    expect(screen.getByRole('heading', { name: 'How much in March?' })).toHaveFocus()
    expect(announcement()).toHaveTextContent('Question sent')

    const [started, stepStarted, stepFinished, ...rest] = eventsOf('card-drop-en', null)
    if (!started || !stepStarted || !stepFinished) throw new Error('The answer is too short')
    await send(started, stepStarted)
    const steps = within(screen.getByRole('region', { name: 'Queries' }))
    expect(steps.getByRole('listitem')).toHaveTextContent('Gross revenue')
    expect(steps.getByText('Running')).toBeVisible()
    expect(screen.getByText('Answered now by synthetic-model', { exact: false })).toBeVisible()

    await send(stepFinished)
    expect(steps.getByText('Done')).toBeVisible()
    expect(announcement()).toHaveTextContent('Query r1 finished: Gross revenue.')
    expect(screen.queryByText('Numbers checked.')).not.toBeInTheDocument()

    await send(...rest)
    expect(screen.getByText(/Most of the change is in credit card/)).toBeVisible()
    expect(screen.getByText('Numbers checked.')).toBeVisible()
    expect(announcement()).toHaveTextContent('The answer is ready')
    expect(screen.queryByRole('button', { name: 'Stop' })).not.toBeInTheDocument()
    await expectNoAccessibilityProblems()
  })

  it('cancels the running answer when another question takes its place', async () => {
    const { user, source, signals, send } = await openSample()
    await send(...eventsOf('card-drop-en').slice(0, 2))
    await user.type(screen.getByLabelText('Your question'), 'How much?{Enter}')

    expect(signals[0]?.aborted).toBe(true)
    expect(screen.getByRole('heading', { name: 'How much?' })).toHaveFocus()
    expect(source.ask).toHaveBeenCalledOnce()
    await send(...eventsOf('declined', null))
    expect(screen.getByRole('heading', { name: 'This data cannot answer that' })).toBeVisible()
  })

  it('asks again when the previous answer has not ended in the API yet', async () => {
    const { user, source, send } = await openSample()
    await user.type(screen.getByLabelText('Your question'), 'How much?{Enter}')
    await send({ code: 'busy' })
    expect(screen.queryByText('Another answer is still in progress')).not.toBeInTheDocument()
    await waitFor(() => expect(source.ask).toHaveBeenCalledTimes(2))
    await send(...eventsOf('declined', null))
    expect(screen.getByRole('heading', { name: 'This data cannot answer that' })).toBeVisible()
  })

  it('selects the store again when the session expired, and only explains a second refusal', async () => {
    const { user, source, send } = await open()
    await user.type(screen.getByLabelText('Your question'), 'How much?{Enter}')
    await send({ code: 'no_session' })
    expect(source.selectStore).toHaveBeenCalledTimes(2)
    expect(source.selectStore).toHaveBeenLastCalledWith('aurora')
    expect(source.ask).toHaveBeenCalledTimes(2)
    expect(screen.getByText('The model is choosing the queries.')).toBeVisible()

    await send({ code: 'no_session' })
    expect(source.ask).toHaveBeenCalledTimes(2)
    expect(screen.getAllByText('The store was not remembered')[0]).toBeVisible()
  })

  it('does not send an empty question', async () => {
    const { user, source } = await open()
    await user.type(screen.getByLabelText('Your question'), '   ')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Write a question first')
    expect(screen.getByLabelText('Your question')).toHaveFocus()
    expect(source.ask).not.toHaveBeenCalled()
  })

  // The session still has the previous store, so the answer would be about the wrong one.
  it('does not send a question while the store is changing', async () => {
    const { user, source } = await open()
    source.samples.mockReturnValueOnce(new Promise(() => {}))
    await user.click(screen.getByRole('radio', { name: 'Boreal Casa' }))
    await user.type(screen.getByLabelText('Your question'), 'How much?{Enter}')
    expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled()
    expect(screen.getByLabelText('Your question')).toHaveValue('How much?')
    expect(source.ask).not.toHaveBeenCalled()
  })

  it('warns about personal data next to the field', async () => {
    await open()
    expect(screen.getByLabelText('Your question')).toHaveAccessibleDescription(
      /free tier of Google Gemini.*30 days.*personal or confidential/,
    )
  })

  it('stops when asked, and keeps what arrived', async () => {
    const { user, signals, send } = await openSample()
    await send(...eventsOf('card-drop-en').slice(0, 4))
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(signals[0]?.aborted).toBe(true)
    expect(screen.getByText(/You stopped this answer/)).toBeVisible()
    expect(screen.getByText('Not finished')).toBeVisible()
    expect(screen.getByRole('heading', { name: QUESTION })).toHaveFocus()
  })

  it('does not lose the focus when "Stop" disappears by itself', async () => {
    const { send } = await openSample()
    screen.getByRole('button', { name: 'Stop' }).focus()
    await send(...eventsOf('card-drop-en'))
    expect(screen.getByRole('heading', { name: QUESTION })).toHaveFocus()
  })
})

describe('the next question', () => {
  it('starts in the field, ready to replace the previous one', async () => {
    const { user, source, send } = await open()
    const field = screen.getByLabelText('Your question')
    await user.type(field, 'How much?{Enter}')
    expect(screen.queryByRole('button', { name: 'Ask another question' })).not.toBeInTheDocument()
    await send(...eventsOf('declined', null))
    await user.click(screen.getByRole('button', { name: 'Ask another question' }))
    expect(field).toHaveFocus()
    await user.keyboard('And in May?{Enter}')
    expect(source.ask).toHaveBeenLastCalledWith(
      { question: 'And in May?', language: 'en' },
      expect.any(AbortSignal),
    )
  })

  it('starts in the samples when there is no field', async () => {
    const { user, send } = await openSample({ kind: 'recorded' })
    await send(...eventsOf('declined'))
    await user.click(screen.getByRole('button', { name: 'Ask another question' }))
    expect(screen.getByRole('heading', { name: 'Sample questions' })).toHaveFocus()
  })
})

describe('what arrives late', () => {
  it.each([
    ['an event', eventsOf('number-check')],
    ['a failure', [{ code: 'connection_lost' } as const]],
  ])('ignores %s of an answer that another one replaced', async (_, late) => {
    const { user, send, sendTo } = await openSample()
    await user.type(screen.getByLabelText('Your question'), 'How much?{Enter}')
    await sendTo(0, ...late)
    expect(screen.getByRole('heading', { name: 'How much?' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Stop' })).toBeVisible()
    // The late answer is about another store, which would also move the page to it.
    expect(screen.getByRole('radio', { name: 'Aurora Livros' })).toBeChecked()

    await send(...eventsOf('declined', null))
    expect(screen.getByRole('heading', { name: 'This data cannot answer that' })).toBeVisible()
  })

  it('ignores the events of an answer after its store was left', async () => {
    const { user, sendTo } = await openSample()
    await user.click(screen.getByRole('radio', { name: 'Cedro Aventura' }))
    await sendTo(0, ...eventsOf('card-drop-en'))
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Cedro Aventura' })).toBeChecked()
  })

  it('ignores the samples of a store that was left', async () => {
    const { user, source } = await open()
    const aurora = await source.samples()
    const slow = Promise.withResolvers<typeof aurora>()
    source.samples.mockReturnValueOnce(slow.promise)
    await user.click(screen.getByRole('radio', { name: 'Cedro Aventura' }))
    await user.click(screen.getByRole('radio', { name: 'Boreal Casa' }))
    await screen.findByRole('button', { name: /sales go last month/ })
    await act(async () => slow.resolve(aurora))
    expect(screen.getByRole('button', { name: /sales go last month/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: QUESTION })).not.toBeInTheDocument()
  })

  it('cancels the answer when the page closes', async () => {
    const { signals, unmount } = await openSample()
    expect(signals[0]?.aborted).toBe(false)
    unmount()
    expect(signals[0]?.aborted).toBe(true)
  })
})

describe('stores', () => {
  it('cancels the running answer when the store changes', async () => {
    const { user, source, signals, send } = await openSample()
    await send(...eventsOf('card-drop-en').slice(0, 2))
    await user.click(screen.getByRole('radio', { name: 'Boreal Casa' }))

    expect(signals[0]?.aborted).toBe(true)
    expect(source.selectStore).toHaveBeenLastCalledWith('boreal')
    expect(screen.getByText(/the answer that was running was canceled/)).toBeVisible()
    expect(screen.queryByRole('heading', { name: QUESTION })).not.toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /sales go last month/ })).toBeVisible()
  })

  it('selects the store of a sample again, in case another tab changed it', async () => {
    const { source } = await openSample()
    expect(source.selectStore).toHaveBeenCalledTimes(2)
    expect(source.selectStore).toHaveBeenLastCalledWith('aurora')
    expect(source.askSample).toHaveBeenCalledWith('card-drop-en', expect.any(AbortSignal))
  })

  it('follows the store of the answer when another tab changed it', async () => {
    const { send } = await openSample()
    await send(...eventsOf('number-check'))
    expect(screen.getByRole('radio', { name: 'Boreal Casa' })).toBeChecked()
    expect(screen.getByText(/This answer is about Boreal Casa/)).toBeVisible()
    expect(screen.getByRole('heading', { name: /sales go last month/ })).toBeVisible()
  })
})

describe('answers without a complete text', () => {
  it('declines and suggests what can be asked', async () => {
    const { send } = await openSample()
    await send(...eventsOf('declined'))
    expect(screen.getByRole('heading', { name: 'This data cannot answer that' })).toBeVisible()
    const suggestions = within(screen.getByRole('region', { name: 'You can ask about' }))
    expect(suggestions.getByText('Net revenue')).toBeVisible()
    expect(screen.queryByText('Numbers checked.')).not.toBeInTheDocument()
    await expectNoAccessibilityProblems()
  })

  it('says that a part was not answered', async () => {
    const { send } = await openSample()
    await send(...eventsOf('partly'))
    expect(screen.getByText(/Part of the question is outside the catalog/)).toBeVisible()
  })

  it('explains a discarded text', async () => {
    const { send } = await openSample()
    await send(...eventsOf('number-check'))
    expect(screen.getByText('The text was discarded')).toBeVisible()
    expect(announcement()).toHaveTextContent('without a text')
  })

  it('explains refused and slow queries, and the limit of queries', async () => {
    const { send } = await openSample()
    await send(...eventsOf('step-limit'))
    expect(screen.getByText(/never reached the database/)).toBeVisible()
    expect(screen.getByText(/Ask about a shorter period/)).toBeVisible()
    expect(screen.getByText('No conclusion')).toBeVisible()
    await expectNoAccessibilityProblems()
  })
})

describe('failures', () => {
  // A region that appears together with its text is not read by every screen reader.
  it('announces a problem in a region that was already on the page', async () => {
    const fake = createFakeSource()
    fake.source.status.mockRejectedValueOnce(new AnswerSourceError({ code: 'connection_lost' }))
    fake.source.samples.mockRejectedValueOnce(new AnswerSourceError({ code: 'internal' }))
    const user = userEvent.setup()
    render(<App source={fake.source} />)
    const regions = screen.getAllByRole('status')
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(regions[0]).toBeEmptyDOMElement()

    const region = (await screen.findByText('Something failed in the system')).closest(
      '[role=status]',
    )
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await user.click(await screen.findByRole('button', { name: QUESTION }))
    expect(region).toBeInTheDocument()
    expect(region).toBeEmptyDOMElement()

    const before = screen.getAllByRole('status')
    await user.click(screen.getByRole('radio', { name: 'Boreal Casa' }))
    const canceled = screen.getByText(/the answer that was running was canceled/)
    expect(before).toContain(canceled.closest('[role=status]'))
  })

  it.each<[Failure, string]>([
    [{ code: 'rate_limited', retryAfter: 29.2 }, 'Wait 30 seconds'],
    [{ code: 'live_unavailable' }, 'The live model is off'],
    [{ code: 'connection_lost' }, 'The connection was lost'],
    [{ code: 'recordings_missing' }, 'The recordings are not here'],
  ])('explains %o', async (failure, text) => {
    const { send } = await openSample()
    await send(failure)
    expect(screen.getAllByText(text, { exact: false })[0]).toBeVisible()
    expect(screen.getByRole('button', { name: QUESTION })).toBeEnabled()
  })

  it.each([
    ['quota_exhausted', 'The free quota of the model is over for today'],
    ['model_unavailable', 'The model did not answer'],
    ['internal', 'Something failed in the system'],
  ] as const)('explains the event %s and identifies the question', async (code, title) => {
    const { send } = await openSample()
    await send(...eventsOf('card-drop-en').slice(0, 1), { type: 'error', code })
    expect(announcement()).toHaveTextContent(title)
    expect(screen.getByText('synthetic-question')).toBeVisible()
    await expectNoAccessibilityProblems()
  })

  it('repeats the same question when the visitor tries again', async () => {
    const { user, source, send } = await open()
    await user.type(screen.getByLabelText('Your question'), 'How much?{Enter}')
    await user.clear(screen.getByLabelText('Your question'))
    await send({ code: 'connection_lost' })
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(source.ask).toHaveBeenCalledTimes(2)
    expect(source.ask).toHaveBeenLastCalledWith(
      { question: 'How much?', language: 'en' },
      expect.any(AbortSignal),
    )
    expect(screen.getByRole('heading', { name: 'How much?' })).toHaveFocus()
    await send(...eventsOf('declined', null))
    expect(screen.getByText(/January 1, 2025/)).toBeVisible()
  })

  it('repeats a sample as a sample', async () => {
    const { user, source, send } = await openSample()
    await send({ type: 'error', code: 'internal' })
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(source.askSample).toHaveBeenCalledTimes(2)
    expect(source.askSample).toHaveBeenLastCalledWith('card-drop-en', expect.any(AbortSignal))
    expect(source.ask).not.toHaveBeenCalled()
  })

  // Asking at once would fail again, and count one more question.
  it.each<Failure>([{ code: 'quota_exhausted' }, { code: 'rate_limited', retryAfter: 30 }])(
    'does not offer to repeat after %o',
    async (failure) => {
      const { send } = await openSample()
      await send(failure)
      expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    },
  )

  it('suggests the samples only after a question that needed the live model', async () => {
    const { user, send } = await openSample()
    const suggestion = /sample questions still work/
    await send({ type: 'error', code: 'model_unavailable' })
    expect(screen.queryByText(suggestion)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Your question'), 'How much?{Enter}')
    await send({ type: 'error', code: 'model_unavailable' })
    expect(screen.getByText(suggestion)).toBeVisible()
  })

  it('tries again when the page cannot load', async () => {
    const { source } = createFakeSource()
    source.status.mockRejectedValueOnce(new AnswerSourceError({ code: 'connection_lost' }))
    const user = userEvent.setup()
    render(<App source={source} />)
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('radio', { name: 'Aurora Livros' })).toBeChecked()
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('keeps the page when a sheet cannot be drawn', async () => {
    // React reports the error that the boundary catches, which is the point of this test.
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { user, send } = await openSample()
    const [started, step] = eventsOf('card-drop-en')
    if (!started || step?.type !== 'step_started') throw new Error('The answer has no step')
    const broken = structuredClone(step)
    Object.assign(broken.request.arguments, { metric: 'unknown' })
    await send(started, broken)
    expect(screen.getByRole('alert')).toHaveTextContent('The data could not be read')
    expect(report).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: QUESTION }))
    await send(...eventsOf('card-drop-en'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Numbers checked.')).toBeVisible()
  })

  it('reads only the samples again when they are what failed', async () => {
    const { user, source } = await open()
    source.samples.mockRejectedValueOnce(new AnswerSourceError({ code: 'connection_lost' }))
    await user.click(screen.getByRole('radio', { name: 'Boreal Casa' }))
    await user.type(screen.getByLabelText('Your question'), 'How much?')
    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('button', { name: /sales go last month/ })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Sample questions' })).toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Boreal Casa' })).toBeChecked()
    expect(screen.getByLabelText('Your question')).toHaveValue('How much?')
    expect(source.status).toHaveBeenCalledOnce()
  })
})

describe('without a live model', () => {
  it('offers only the samples in the local system', async () => {
    await open({ status: { live_model: null } })
    expect(screen.queryByLabelText('Your question')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Free questions are off' })).toBeVisible()
  })

  it('says in the demo that the answers are recorded, by which model and when', async () => {
    const { send } = await openSample({ kind: 'recorded' })
    const notice = screen.getByRole('complementary')
    expect(notice).toHaveTextContent('recorded from a real run')
    await send(...eventsOf('card-drop-en'))
    expect(notice).toHaveTextContent('synthetic-model, Dec 31, 2026')
    expect(screen.queryByLabelText('Your question')).not.toBeInTheDocument()
    await expectNoAccessibilityProblems()
  })
})

it('keeps the sheet in the language of the answer', async () => {
  const { user, send } = await openSample()
  await send(...eventsOf('card-drop-en'))
  await user.click(screen.getByRole('button', { name: 'PT: Português' }))
  expect(screen.getByLabelText('Sua pergunta')).toBeVisible()
  expect(screen.getByText('Numbers checked.')).toBeVisible()
  expect(screen.getByRole('article')).toHaveAttribute('lang', 'en')
})

it('announces the progress in the language of the page', async () => {
  const { user, send } = await openSample()
  await user.click(screen.getByRole('button', { name: 'PT: Português' }))
  await send(...eventsOf('card-drop-en').slice(0, 3))
  expect(announcement()).toHaveTextContent('Consulta r1 pronta: Receita bruta.')
})

// Otherwise a character in the text could show the digits of a number in another order.
it('isolates the writing direction of every value', async () => {
  const { send } = await openSample()
  await send(...eventsOf('declined'))
  const value = screen.getByText(/January 1, 2025/)
  expect(value.tagName).toBe('BDI')
  expect(value).toHaveAttribute('dir', 'ltr')
})
