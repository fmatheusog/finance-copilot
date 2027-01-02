import { randomUUID } from 'node:crypto'
import { afterAll, expect, it } from 'vitest'
import { connect } from './connection.ts'
import { purgeAudit } from './purge-audit.ts'
import { testDatabaseUrl } from './testing/index.ts'

const owner = connect(testDatabaseUrl('owner'))
afterAll(() => owner.destroy())

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000)

// The page promises to keep questions for about 30 days, no more and no less.
it('deletes only the entries older than 30 days', async () => {
  const entry = {
    store_id: 'aurora',
    language: 'en',
    question: 'purge test',
    outcome: 'answered',
    tool_calls: '[]',
    model: 'scripted',
    duration_ms: 1,
    input_tokens: 0,
    output_tokens: 0,
  }
  const [old, recent] = [randomUUID(), randomUUID()]
  await owner
    .insertInto('audit.questions')
    .values([
      { ...entry, id: old, asked_at: daysAgo(31) },
      { ...entry, id: recent, asked_at: daysAgo(29) },
    ])
    .execute()

  expect(await purgeAudit(owner)).toBe(1)
  const left = await owner
    .selectFrom('audit.questions')
    .select('id')
    .where('id', 'in', [old, recent])
    .execute()
  expect(left).toEqual([{ id: recent }])
})
