/** Calculations of the line chart, apart from the component to be tested as numbers. */

export interface Scale {
  /** Values with a grid line, from the smallest to the largest. */
  ticks: number[]
  /** Distance of a value from the top, from 0 to 100. */
  y: (value: number) => number
}

/** About how many spaces there are between the grid lines. */
const SPACES = 3

/** Chooses round limits that contain every value. */
export function createScale(values: readonly (number | null)[], fromZero: boolean): Scale {
  const known = values.filter((value) => value !== null)
  if (fromZero) known.push(0)
  const min = Math.min(...known)
  const max = Math.max(...known)
  const step = roundStep((max - min || Math.abs(max) || 1) / SPACES)
  const first = Math.floor(min / step)
  // At least one space, for when every value is the same.
  const last = Math.max(Math.ceil(max / step), first + 1)
  const range = last - first
  return {
    ticks: Array.from({ length: range + 1 }, (_, index) => (first + index) * step),
    y: (value) => (1 - (value / step - first) / range) * 100,
  }
}

/** The next number that people count with: 1, 2 or 5 followed by zeros. */
function roundStep(step: number): number {
  const power = 10 ** Math.floor(Math.log10(step))
  const round = [1, 2, 5].find((multiple) => multiple * power >= step)
  return (round ?? 10) * power
}

/**
 * The line that joins the values. A date without data breaks it: joining the neighbors would
 * suggest a value that does not exist.
 */
export function linePath(values: readonly (number | null)[], scale: Scale): string {
  let drawing = false
  return values
    .flatMap((value, index) => {
      if (value === null) {
        drawing = false
        return []
      }
      const x = ((index / (values.length - 1)) * 100).toFixed(2)
      const point = `${x} ${scale.y(value).toFixed(2)}`
      // A line without length is drawn as a dot, which shows a value between two gaps.
      const command = drawing ? `L${point}` : `M${point}L${point}`
      drawing = true
      return [command]
    })
    .join('')
}
