import { describe, expect, it } from 'vitest'
import { createScale, linePath } from './line-geometry.ts'

describe('createScale', () => {
  it('uses round values that contain the data', () => {
    expect(createScale([12, 87, 41], true).ticks).toEqual([0, 50, 100])
  })

  it('includes negative values and zero', () => {
    const scale = createScale([-30, 60], true)
    expect(scale.ticks[0]).toBeLessThanOrEqual(-30)
    expect(scale.ticks).toContain(0)
  })

  it('does not stretch a rate down to zero', () => {
    expect(createScale([0.86, 0.91], false).ticks[0]).toBeGreaterThan(0.8)
  })

  it('puts the largest tick at the top and the smallest at the bottom', () => {
    const scale = createScale([0, 90], true)
    expect(scale.y(scale.ticks.at(-1) ?? 0)).toBe(0)
    expect(scale.y(0)).toBe(100)
  })

  it.each([
    ['the same value', [5, 5]],
    ['only zeros', [0, 0]],
    ['no data', [null, null]],
  ])('has a valid scale for %s', (_, values) => {
    const scale = createScale(values, true)
    expect(scale.ticks.length).toBeGreaterThan(1)
    expect(Number.isFinite(scale.y(0))).toBe(true)
  })
})

describe('linePath', () => {
  const scale = { ticks: [0, 100], y: (value: number) => 100 - value }

  it('breaks the line where there is no data', () => {
    const path = linePath([0, 50, null, 100, 100], scale)
    expect(path.match(/M/g)).toHaveLength(2)
    expect(path).not.toContain('NaN')
  })

  it('keeps a value between two gaps visible', () => {
    expect(linePath([null, 50, null], scale)).toBe('M50.00 50.00L50.00 50.00')
  })
})
