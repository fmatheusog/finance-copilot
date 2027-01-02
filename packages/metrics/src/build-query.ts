/**
 * Builds the SQL of each metric (ADR 0004).
 *
 * The SQL is written as text, with line breaks, because it is also shown to the visitor.
 * Names of tables and columns come only from the constants in this file. Everything that
 * comes from a request is a parameter.
 *
 * No query mentions the store. The database applies the isolation policy, and the store
 * picked by the visitor is selected in `withStore`.
 */
import type { Filters, MetricId, MetricRequest, Period } from '@finance-copilot/contracts'
import { type RawBuilder, sql } from 'kysely'

/**
 * One group returned by the database. A ratio is not divided in SQL: with both parts, the
 * total of a period can be calculated from its groups, while an average of averages
 * would be wrong. For sums, the denominator is null.
 */
export interface QueryRow {
  key: string | null
  numerator: number
  denominator: number | null
}

type Grouping = MetricRequest['group_by']

/** Each metric counts something from payments, from refunds or from both. */
export function buildQuery(
  metric: MetricId,
  period: Period,
  grouping: Grouping,
  filters: Filters = {},
): RawBuilder<QueryRow> {
  switch (metric) {
    case 'gross_revenue':
      return fromPayments(sql`sum(p.amount_cents)`, sql`NULL::bigint`, period, grouping, filters, {
        onlyApproved: true,
      })
    case 'average_order_value':
      // An order has at most one approved payment, so counting payments counts orders.
      return fromPayments(sql`sum(p.amount_cents)`, sql`count(*)`, period, grouping, filters, {
        onlyApproved: true,
      })
    case 'approval_rate':
      return fromPayments(
        sql`count(*) FILTER (WHERE p.status = 'approved')`,
        sql`count(*)`,
        period,
        grouping,
        filters,
        { onlyApproved: false },
      )
    case 'refunds':
      return refunds(period, grouping, filters)
    case 'net_revenue':
      return netRevenue(period, grouping, filters)
  }
}

function fromPayments(
  numerator: RawBuilder<unknown>,
  denominator: RawBuilder<unknown>,
  period: Period,
  grouping: Grouping,
  filters: Filters,
  { onlyApproved }: { onlyApproved: boolean },
): RawBuilder<QueryRow> {
  return sql<QueryRow>`SELECT ${groupKey(grouping, sql`p.paid_on`)} AS key,
  ${numerator} AS numerator,
  ${denominator} AS denominator
FROM shop.payments p
JOIN shop.orders o ON o.store_id = p.store_id AND o.id = p.order_id
WHERE p.paid_on BETWEEN ${period.from} AND ${period.to}${
    onlyApproved ? sql`\n  AND p.status = 'approved'` : sql``
  }${filterConditions(filters)}
GROUP BY key
ORDER BY key`
}

function refunds(period: Period, grouping: Grouping, filters: Filters): RawBuilder<QueryRow> {
  return sql<QueryRow>`SELECT ${groupKey(grouping, sql`r.refunded_on`)} AS key,
  sum(r.amount_cents) AS numerator,
  NULL::bigint AS denominator
FROM shop.refunds r
JOIN shop.payments p ON p.store_id = r.store_id AND p.id = r.payment_id
JOIN shop.orders o ON o.store_id = p.store_id AND o.id = p.order_id
WHERE r.refunded_on BETWEEN ${period.from} AND ${period.to}${filterConditions(filters)}
GROUP BY key
ORDER BY key`
}

/**
 * Payments and refunds are added as two lists, and not joined: a payment with two refunds
 * would appear twice in a join, and its amount would be counted twice.
 */
function netRevenue(period: Period, grouping: Grouping, filters: Filters): RawBuilder<QueryRow> {
  const conditions = filterConditions(filters)
  return sql<QueryRow>`SELECT key, sum(cents) AS numerator, NULL::bigint AS denominator
FROM (
  SELECT ${groupKey(grouping, sql`p.paid_on`)} AS key, p.amount_cents AS cents
  FROM shop.payments p
  JOIN shop.orders o ON o.store_id = p.store_id AND o.id = p.order_id
  WHERE p.paid_on BETWEEN ${period.from} AND ${period.to}
  AND p.status = 'approved'${conditions}
  UNION ALL
  SELECT ${groupKey(grouping, sql`r.refunded_on`)} AS key, -r.amount_cents AS cents
  FROM shop.refunds r
  JOIN shop.payments p ON p.store_id = r.store_id AND p.id = r.payment_id
  JOIN shop.orders o ON o.store_id = p.store_id AND o.id = p.order_id
  WHERE r.refunded_on BETWEEN ${period.from} AND ${period.to}${conditions}
) AS movements
GROUP BY key
ORDER BY key`
}

const DIMENSION_COLUMNS = {
  payment_method: sql`p.method`,
  sales_channel: sql`o.channel`,
  product_category: sql`o.category`,
}

/** Column or expression that names the group of each row. Without grouping, all share one. */
function groupKey(grouping: Grouping, dateColumn: RawBuilder<unknown>): RawBuilder<unknown> {
  switch (grouping) {
    case undefined:
      return sql`NULL::text`
    case 'payment_method':
    case 'sales_channel':
    case 'product_category':
      return DIMENSION_COLUMNS[grouping]
    case 'day':
      return sql`${dateColumn}::text`
    case 'week':
    case 'month':
      // The conversion to timestamp, without time zone, keeps the setting of the server
      // from moving a date to another day.
      return sql`date_trunc(${sql.lit(grouping)}, ${dateColumn}::timestamp)::date::text`
  }
}

/** Conditions for the chosen filters, each in its own line. */
function filterConditions(filters: Filters): RawBuilder<unknown> {
  const conditions = Object.entries(DIMENSION_COLUMNS).flatMap(([dimension, column]) => {
    const value = filters[dimension as keyof Filters]
    return value ? [sql`\n  AND ${column} = ${value}`] : []
  })
  return conditions.length ? sql.join(conditions, sql``) : sql``
}
