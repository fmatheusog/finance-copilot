import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseRecording, type Recording } from '@finance-copilot/agent'

/**
 * Reads the recorded answers offered as samples, by identifier.
 *
 * It runs once, when the server starts. An invalid file stops the start, instead of showing
 * up later as a sample that does not work.
 */
export async function loadSamples(directory: string): Promise<Map<string, Recording>> {
  const files = (await readdir(directory)).filter((name) => name.endsWith('.json')).sort()
  const samples = new Map<string, Recording>()
  for (const name of files) {
    try {
      const recording = parseRecording(JSON.parse(await readFile(join(directory, name), 'utf8')))
      if (samples.has(recording.id)) throw new Error(`Another file already has this id`)
      // A wrong answer is useful for tests, and not as an example for a visitor.
      if (recording.passed) samples.set(recording.id, recording)
    } catch (error) {
      throw new Error(`The sample ${name} cannot be used`, { cause: error })
    }
  }
  return samples
}
