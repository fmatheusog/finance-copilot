/**
 * The full list of segments of a grouping.
 *
 * The database only returns groups that have rows. A day without sales would then vanish
 * from a chart, and a category that stopped selling would vanish from a comparison. Both
 * are often the answer to the question, so every expected segment is always listed.
 */
import {
  type Filters,
  type MetricRequest,
  PAYMENT_METHODS,
  type Period,
  PRODUCT_CATEGORIES,
  SALES_CHANNELS,
  type StoreId,
  type TimeGroup,
} from '@finance-copilot/contracts'

type Grouping = NonNullable<MetricRequest['group_by']>

export function expectedSegments(
  storeId: StoreId,
  grouping: Grouping,
  period: Period,
  filters: Filters = {},
): readonly string[] {
  switch (grouping) {
    case 'payment_method':
      return filters.payment_method ? [filters.payment_method] : PAYMENT_METHODS
    case 'sales_channel':
      return filters.sales_channel ? [filters.sales_channel] : SALES_CHANNELS
    case 'product_category':
      return filters.product_category ? [filters.product_category] : PRODUCT_CATEGORIES[storeId]
    default:
      return timeSegments(grouping, period)
  }
}

/**
 * Lists the days, weeks or months of a period, each named by its first day.
 *
 * The first and the last ones can extend beyond the period, and then have only part of
 * their data.
 */
function timeSegments(group: TimeGroup, { from, to }: Period): string[] {
  const segments: string[] = []
  const date = new Date(`${from}T00:00:00Z`)
  if (group === 'month') date.setUTCDate(1)
  // getUTCDay starts on Sunday. This counts the days since Monday, as PostgreSQL does.
  if (group === 'week') date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))

  while (isoDay(date) <= to) {
    segments.push(isoDay(date))
    if (group === 'month') date.setUTCMonth(date.getUTCMonth() + 1)
    else date.setUTCDate(date.getUTCDate() + (group === 'week' ? 7 : 1))
  }
  return segments
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10)
