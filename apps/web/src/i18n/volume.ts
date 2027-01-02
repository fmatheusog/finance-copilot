import { formatVolume, type Measure, type MetricId } from '@finance-copilot/contracts'
import { useTexts } from './language.tsx'

/**
 * Writes how many attempts or orders are behind a ratio, with the same words as the text of
 * the answer. A rate of 100% means little when there were only two. Sums have no volume.
 */
export function useVolume(): (metric: MetricId, measure: Measure) => string | undefined {
  const { language } = useTexts()
  return (metric, { volume }) =>
    volume === null ? undefined : formatVolume(metric, volume, language)
}
