import { describe, expect, it, vi } from 'vitest'
import { readServerSentEvents } from './server-sent-events.ts'

/** A stream that delivers the bytes in pieces of the given size. */
function streamOf(text: string, size = Number.POSITIVE_INFINITY, onCancel?: () => void) {
  const bytes = new TextEncoder().encode(text)
  let position = 0
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (position >= bytes.length) return controller.close()
      const end = Math.min(position + size, bytes.length)
      controller.enqueue(bytes.slice(position, end))
      position = end
    },
    ...(onCancel ? { cancel: onCancel } : {}),
  })
}

describe('readServerSentEvents', () => {
  const text = 'data: {"text":"março – R$ 1"}\n\ndata: {"text":"não 🧾"}\n\n'
  const events = ['{"text":"março – R$ 1"}', '{"text":"não 🧾"}']

  // One byte at a time breaks every line, every separator and every letter with an accent.
  it.each([1, 2, 3, 7, 1000])('joins pieces of %i bytes', async (size) => {
    expect(await Array.fromAsync(readServerSentEvents(streamOf(text, size)))).toEqual(events)
  })

  it('accepts Windows line breaks, comments and other fields', async () => {
    const stream = streamOf(': keep alive\r\n\r\nevent: step\r\nid: 1\r\ndata:one\r\n\r\n', 1)
    expect(await Array.fromAsync(readServerSentEvents(stream))).toEqual(['one'])
  })

  it('joins an event with several data lines', async () => {
    const stream = streamOf('data: one\ndata: two\n\n')
    expect(await Array.fromAsync(readServerSentEvents(stream))).toEqual(['one\ntwo'])
  })

  it('drops an event that was cut before its end', async () => {
    const stream = streamOf('data: one\n\ndata: {"type":"do')
    expect(await Array.fromAsync(readServerSentEvents(stream))).toEqual(['one'])
  })

  it('closes the connection when nobody is reading anymore', async () => {
    const onCancel = vi.fn()
    for await (const _ of readServerSentEvents(streamOf(text, 40, onCancel))) break
    expect(onCancel).toHaveBeenCalled()
  })
})
