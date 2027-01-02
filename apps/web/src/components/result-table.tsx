/** The same values of the chart, in a table. It is the complete version for everyone. */
import {
  type ComparisonResult,
  formatChange,
  formatPeriod,
  formatSegment,
  formatValue,
  GROUPING_LABELS,
  type Measure,
  type MetricResult,
} from '@finance-copilot/contracts'
import type { ReactNode } from 'react'
import { useTexts } from '../i18n/language.tsx'
import { nameSegment } from '../i18n/name-segment.ts'
import { useVolume } from '../i18n/volume.ts'

interface ResultTableProps {
  result: MetricResult | ComparisonResult
  /** Key of the row that the visitor opened from the text. */
  opened: string | null
}

export function ResultTable({ result, opened }: ResultTableProps) {
  const { texts, language } = useTexts()
  const volume = useVolume()
  const { metric, group_by } = result.request

  const measure = (value: Measure) => (
    <>
      {formatValue(metric, value.value, language)}
      <span className="block text-ink-soft">{volume(metric, value)}</span>
    </>
  )

  const { columns, rows, total } =
    result.kind === 'metric'
      ? {
          columns: [texts.result.value],
          rows: result.segments.map((segment) => ({
            key: segment.key,
            name: nameSegment(result, segment.key, language),
            cells: [measure(segment.measure)],
          })),
          total: [measure(result.total)],
        }
      : {
          columns: [
            formatPeriod(result.request.first_period, language),
            formatPeriod(result.request.second_period, language),
            texts.result.change,
          ],
          rows: result.segments.map(({ key, change }) => ({
            key,
            name: formatSegment(key, language),
            cells: [
              measure(change.first),
              measure(change.second),
              formatChange(metric, change, language),
            ],
          })),
          total: [
            measure(result.total.first),
            measure(result.total.second),
            formatChange(metric, result.total, language),
          ],
        }

  return (
    <table className="w-full text-note tabular-nums font-stretch-condensed sm:text-ui">
      <thead>
        <tr className="align-bottom">
          {group_by ? (
            <HeadCell>{GROUPING_LABELS[group_by][language]}</HeadCell>
          ) : (
            // The only row is the total, and its name needs no title.
            <td />
          )}
          {columns.map((column) => (
            <HeadCell key={column} numeric>
              {column}
            </HeadCell>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, name, cells }) => (
          <Row key={key} name={name} cells={cells} columns={columns} opened={key === opened} />
        ))}
      </tbody>
      <tfoot className="border-t border-control font-bold">
        <Row
          name={texts.result.total}
          cells={total}
          columns={columns}
          opened={opened === 'total'}
        />
      </tfoot>
    </table>
  )
}

function HeadCell({ numeric = false, children }: { numeric?: boolean; children: string }) {
  return (
    <th
      scope="col"
      className={`p-2 font-medium text-ink-soft ${numeric ? 'text-right' : 'text-left'}`}
    >
      {children}
    </th>
  )
}

interface RowProps {
  name: string
  cells: ReactNode[]
  /** Titles of the columns, which identify the cells. */
  columns: string[]
  opened: boolean
}

function Row({ name, cells, columns, opened }: RowProps) {
  return (
    <tr className="align-top odd:bg-bar">
      <th scope="row" className="p-2 text-left font-bold">
        <span className={opened ? 'highlight' : ''}>{name}</span>
      </th>
      {columns.map((column, position) => (
        <td key={column} className="p-2 text-right">
          {cells[position]}
        </td>
      ))}
    </tr>
  )
}
