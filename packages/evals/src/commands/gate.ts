/**
 * Command `pnpm eval:gate`: fails when this version has no approved live evaluation.
 *
 * CI runs it on every pull request. It only reads files, so it needs no key.
 */
import { GEMINI_MODEL } from '@finance-copilot/agent'
import { calculateFingerprint } from '../fingerprint.ts'
import { judge, judgeMerge, readReports } from '../report.ts'

const fingerprint = calculateFingerprint()
const reports = await readReports(fingerprint)
if (reports.some(({ model }) => model !== GEMINI_MODEL)) {
  throw new Error(`Expected all live reports to use ${GEMINI_MODEL}`)
}
const { approved, reasons, answerable, others } = process.argv.includes('--release')
  ? judge(reports, 3)
  : judgeMerge(reports)
console.log(
  `Version ${fingerprint}: ${answerable.passed}/${answerable.total} answerable and ${others.passed}/${others.total} other questions passed`,
)
if (!approved) {
  for (const reason of reasons) console.error(reason)
  console.error('Run pnpm eval:live and commit the report (docs/evaluation.md).')
  process.exitCode = 1
}
