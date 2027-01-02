import { formatCount, type Measure, type MetricId } from '@finance-copilot/contracts'
import { useTexts } from './language.tsx'

/**
 * Writes how many attempts or orders are behind a ratio, such as "1,034 attempts". A rate of
 * 100% means little when there were only two. Sums have no volume.
 */
export function useVolume(): (metric: MetricId, measure: Measure) => string | undefined {
  const { texts, language } = useTexts()
  return (metric, { volume }) => {
    if (volume === null) return undefined
    const count = formatCount(volume, language)
    return metric === 'average_order_value'
      ? texts.result.volume.average_order_value(count)
      : texts.result.volume.approval_rate(count)
  }
}
