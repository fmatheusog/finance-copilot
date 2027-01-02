import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseRecording, type Recording } from '@finance-copilot/agent'
import { RECORDINGS } from './report.ts'

/** Reads the recording of every question, including the answers that failed. */
export async function readRecordings(): Promise<Recording[]> {
  const files = (await readdir(RECORDINGS)).filter((name) => name.endsWith('.json'))
  return Promise.all(
    files.map(async (name) =>
      parseRecording(JSON.parse(await readFile(join(RECORDINGS, name), 'utf8'))),
    ),
  )
}
