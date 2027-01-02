/** Command `pnpm db:purge-audit`: deletes the audit entries that are older than allowed. */
import { connect, databaseUrl } from '../connection.ts'
import { AUDIT_DAYS, purgeAudit } from '../purge-audit.ts'

const owner = connect(databaseUrl('owner'), { maxConnections: 1 })
try {
  const count = await purgeAudit(owner)
  console.log(`Deleted ${count} audit entries older than ${AUDIT_DAYS} days`)
} finally {
  await owner.destroy()
}
