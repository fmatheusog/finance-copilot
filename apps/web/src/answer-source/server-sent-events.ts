/**
 * Reader of server-sent events.
 *
 * The browser has `EventSource`, but it only makes GET requests and reconnects by itself,
 * which would ask the model again. This reader covers the part of the format that the API
 * uses: `data` lines, comments and an empty line after each event.
 */

/**
 * Gives the data of each event as soon as it is complete.
 *
 * The network can split the text anywhere, including in the middle of a letter with an
 * accent. The decoder keeps the bytes of an incomplete letter, and `line` keeps an
 * incomplete line. An event without its empty line is dropped, because it may be cut.
 */
export async function* readServerSentEvents(
  stream: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let line = ''
  let data: string[] = []
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return
      const lines = (line + decoder.decode(value, { stream: true })).split('\n')
      line = lines.pop() ?? ''
      for (const complete of lines) {
        const text = complete.replace(/\r$/, '')
        if (text.startsWith('data:')) {
          data.push(text.slice('data:'.length).replace(/^ /, ''))
        } else if (text === '' && data.length > 0) {
          yield data.join('\n')
          data = []
        }
      }
    }
  } finally {
    // Also runs when the page stops reading, and tells the API to cancel the work.
    await reader.cancel().catch(() => {})
  }
}
