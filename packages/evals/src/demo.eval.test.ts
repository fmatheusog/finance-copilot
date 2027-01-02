import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DemoAnswerSchema, DemoIndexSchema } from '@finance-copilot/contracts'
import { connect, databaseUrl } from '@finance-copilot/db'
import { Value } from 'typebox/value'
import { afterAll, expect, it } from 'vitest'
import { buildDemo, DEMO } from './demo.ts'
import { readRecordings } from './recordings.ts'

const db = connect(databaseUrl('query'))
afterAll(() => db.destroy())

// Without this, the demo could keep showing what the system no longer does.
it('the committed demo is what the system answers today (run pnpm demo:export)', async () => {
  const expected = await buildDemo(db, await readRecordings())
  const names = (await readdir(DEMO, { recursive: true })).filter((name) => name.endsWith('.json'))
  const committed = new Map(
    await Promise.all(
      names.map(
        async (name) =>
          [name.replaceAll('\\', '/'), await readFile(join(DEMO, name), 'utf8')] as const,
      ),
    ),
  )
  expect([...committed.keys()].sort()).toEqual([...expected.keys()].sort())
  for (const [name, content] of expected) expect(committed.get(name), name).toBe(content)
})

it('every file has the format that the page reads', async () => {
  for (const [name, content] of await buildDemo(db, await readRecordings())) {
    const schema = name === 'index.json' ? DemoIndexSchema : DemoAnswerSchema
    expect(Value.Check(schema, JSON.parse(content)), name).toBe(true)
  }
})
