/**
 * Command `pnpm eval:gate`: fails when this version has no approved live evaluation.
 *
 * CI runs it on every pull request. It only reads files, so it needs no key.
 */
import { calculateFingerprint } from '../fingerprint.ts'
import { judge, readReports } from '../report.ts'

const fingerprint = calculateFingerprint()
const { approved, reasons, answerable, others } = judge(await readReports(fingerprint))
console.log(
  `Version ${fingerprint}: ${answerable.passed}/${answerable.total} answerable and ${others.passed}/${others.total} other questions passed`,
)
if (!approved) {
  for (const reason of reasons) console.error(reason)
  console.error('Run pnpm eval:live and commit the report (docs/evaluation.md).')
  process.exitCode = 1
}
