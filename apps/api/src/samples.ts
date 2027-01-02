import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseRecording, type Recording } from '@finance-copilot/agent'

/**
 * Reads the recorded answers offered as samples, by identifier.
 *
 * It runs once, when the server starts. An invalid file stops the start, instead of showing
 * up later as a sample that does not work.
 */
export async function loadSamples(directory: URL): Promise<Map<string, Recording>> {
  const files = (await readdir(directory)).filter((name) => name.endsWith('.json')).sort()
  const recordings = await Promise.all(
    files.map(async (name) => {
      const content: unknown = JSON.parse(
        await readFile(join(fileURLToPath(directory), name), 'utf8'),
      )
      return parseRecording(content)
    }),
  )
  return new Map(recordings.map((recording) => [recording.id, recording]))
}
