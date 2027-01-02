/** Command `pnpm db:migrate`: brings the database to the latest structure. */
import { connect, databaseUrl } from '../connection.ts'
import { migrateToLatest } from '../migrate.ts'

const owner = connect(databaseUrl('owner'), { maxConnections: 1 })
try {
  const applied = await migrateToLatest(owner)
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Nothing to apply')
} finally {
  await owner.destroy()
}
