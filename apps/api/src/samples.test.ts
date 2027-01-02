import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { loadSamples } from './samples.ts'

const recording = {
  id: 'revenue',
  store: 'aurora',
  language: 'en',
  question: 'How much?',
  model: 'recorded-model',
  recorded_on: '2027-01-02',
  report: 'test/run-1',
  passed: true,
  turns: [{ toolCalls: [], usage: { inputTokens: 1, outputTokens: 1 } }],
}

/** Writes each object to a file of a temporary folder. */
async function folderWith(files: Record<string, object>): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'samples-'))
  onTestFinished(() => rm(folder, { recursive: true }))
  for (const [name, content] of Object.entries(files)) {
    await writeFile(join(folder, name), JSON.stringify(content))
  }
  return folder
}

it('finds each recording by its identifier and ignores other files', async () => {
  const samples = await loadSamples(await folderWith({ 'a.json': recording, '.gitkeep': {} }))
  expect([...samples.keys()]).toEqual(['revenue'])
})

it('does not offer an answer that failed the evaluation', async () => {
  const folder = await folderWith({ 'a.json': { ...recording, passed: false } })
  expect((await loadSamples(folder)).size).toBe(0)
})

it.each([
  // These files are public, so a field that nobody expected could be a leak.
  ['has an extra field', { 'bad.json': { ...recording, headers: { key: 'x' } } }],
  ['has no turns', { 'bad.json': { ...recording, turns: [] } }],
  ['repeats an identifier', { 'a.json': recording, 'bad.json': recording }],
])('says which file is wrong when one %s', async (_, files) => {
  await expect(loadSamples(await folderWith(files))).rejects.toThrow(
    'The sample bad.json cannot be used',
  )
})
