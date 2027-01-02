/**
 * Checks that an answer only talks about segments that were queried.
 *
 * The check of the numbers accepts every value of a query, whatever the words around it. In a
 * live evaluation, the model wrote the approval rate of the whole store as if it were the
 * one of the credit card. The number was real, and the sentence was wrong.
 */
import {
  type ComparisonResult,
  formatSegment,
  type Language,
  type MetricResult,
  PAYMENT_METHODS,
  PRODUCT_CATEGORIES,
  SALES_CHANNELS,
  type Store,
} from '@finance-copilot/contracts'

/** Segments that a result has a value about, because it was grouped or filtered by them. */
export function queriedSegments({
  request,
  segments,
}: MetricResult | ComparisonResult): readonly string[] {
  return [...segments.map(({ key }) => key), ...Object.values(request.filters ?? {})]
}

/** Returns a problem for each segment that the text names and no query was about. */
export function checkSegments(
  text: string,
  queried: ReadonlySet<string>,
  store: Store,
  language: Language,
): string[] {
  // The name of a store can have the one of a category, such as "Aurora Livros".
  const words = text.replaceAll(store.name, '')
  return [...PAYMENT_METHODS, ...SALES_CHANNELS, ...PRODUCT_CATEGORIES[store.id]]
    .filter((key) => !queried.has(key))
    .map((key) => formatSegment(key, language))
    .filter((name) => new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, 'iu').test(words))
    .map(
      (name) =>
        `"${name}" is named, but no query was filtered or grouped by it, so the values are not about it. Query it first, or do not name it.`,
    )
}
