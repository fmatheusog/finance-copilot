/**
 * Command `pnpm demo:export`: writes the files of the public demo from the recordings.
 *
 * Run it after anything that changes the events, such as the format of a value. CI compares
 * the committed files with a new export.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { connect, databaseUrl } from '@finance-copilot/db'
import { buildDemo, DEMO } from '../demo.ts'
import { readRecordings } from '../recordings.ts'

const db = connect(databaseUrl('query'))
try {
  const files = await buildDemo(db, await readRecordings())
  // Starts from nothing, so that the answer to a removed question does not stay behind.
  await rm(DEMO, { recursive: true, force: true })
  for (const [name, content] of files) {
    const path = join(DEMO, name)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, content)
  }
  console.log(`Exported ${files.size - 1} answers to ${DEMO}`)
} finally {
  await db.destroy()
}
