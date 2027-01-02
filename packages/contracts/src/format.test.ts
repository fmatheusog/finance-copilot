import { describe, expect, it } from 'vitest'
import {
  formatChange,
  formatDay,
  formatPeriod,
  formatSegment,
  formatTimeSegment,
  formatValue,
  formatVolume,
} from './format.ts'
import type { Change } from './metrics.ts'

// Intl separates the currency symbol with a non-breaking space in Portuguese.
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replaceAll('\u2009', ' ')

const change = (first: number, second: number, relative: number | null): Change => ({
  first: { value: first, volume: null },
  second: { value: second, volume: null },
  difference: second - first,
  relative_change: relative,
})

describe('formatValue', () => {
  it('writes money and percentages in each language', () => {
    expect(plain(formatValue('gross_revenue', 123_456_789, 'en'))).toBe('R$1,234,567.89')
    expect(plain(formatValue('gross_revenue', 123_456_789, 'pt'))).toBe('R$ 1.234.567,89')
    expect(formatValue('approval_rate', 0.8765, 'en')).toBe('87.7%')
    expect(formatValue('approval_rate', 0.8765, 'pt')).toBe('87,7%')
  })

  // An average can end in half a cent. Requirements: halves are rounded away from zero.
  it('rounds halves away from zero', () => {
    expect(plain(formatValue('average_order_value', 5_000.5, 'en'))).toBe('R$50.01')
    expect(plain(formatValue('net_revenue', -5_000.5, 'en'))).toBe('-R$50.01')
  })

  it('never writes a missing value as zero', () => {
    expect(formatValue('approval_rate', null, 'en')).toBe('no data')
    expect(formatValue('average_order_value', null, 'pt')).toBe('sem dados')
  })
})

describe('formatVolume', () => {
  // An approval rate counts all attempts, and not only the approved ones.
  it('says what was counted', () => {
    expect(formatVolume('approval_rate', 1_557, 'pt')).toBe('1.557 tentativas de pagamento')
    expect(formatVolume('approval_rate', 1, 'en')).toBe('1 payment attempt')
    expect(formatVolume('average_order_value', 2_233, 'en')).toBe(
      '2,233 orders with an approved payment',
    )
  })
})

describe('formatChange', () => {
  it('says the direction, so that the text cannot contradict the number', () => {
    expect(plain(formatChange('gross_revenue', change(10_000, 8_800, -0.12), 'en'))).toBe(
      'a decrease of R$12.00 (12.0%)',
    )
    expect(plain(formatChange('gross_revenue', change(10_000, 11_200, 0.12), 'pt'))).toBe(
      'alta de R$ 12,00 (12,0%)',
    )
  })

  it('uses percentage points for rates', () => {
    expect(formatChange('approval_rate', change(0.9, 0.3, null), 'en')).toBe(
      'a decrease of 60.0 percentage points',
    )
  })

  it('does not call a change that rounds to zero a rise', () => {
    expect(formatChange('approval_rate', change(0.9, 0.9001, null), 'en')).toBe('no change')
    expect(formatChange('gross_revenue', change(100, 100, 0), 'pt')).toBe('sem variação')
  })
})

describe('formatPeriod', () => {
  it.each([
    ['2026-01-01', '2026-12-31', '2026', '2026'],
    ['2026-03-01', '2026-03-31', 'March 2026', 'março de 2026'],
    ['2026-02-01', '2026-02-28', 'February 2026', 'fevereiro de 2026'],
    ['2026-03-01', '2026-03-15', 'March 1 – 15, 2026', '1 – 15 de março de 2026'],
  ])('%s to %s', (from, to, en, pt) => {
    expect(plain(formatPeriod({ from, to }, 'en'))).toBe(en)
    expect(plain(formatPeriod({ from, to }, 'pt'))).toBe(pt)
  })
})

describe('formatSegment and formatDay', () => {
  it('writes values of dimensions and dates', () => {
    expect(formatSegment('credit_card', 'pt')).toBe('Cartão de crédito')
    // Would be March 31 if the date were read in the time zone of São Paulo.
    expect(formatDay('2026-04-01', 'en')).toBe('Apr 1, 2026')
  })
})

describe('formatTimeSegment', () => {
  const period = { from: '2026-03-15', to: '2026-05-06' }

  // A label with more days than the data would suggest a fall that did not happen.
  it.each([
    ['month', '2026-04-01', 'April 2026'],
    ['month', '2026-03-01', 'March 15 – 31, 2026'],
    ['month', '2026-05-01', 'May 1 – 6, 2026'],
    ['week', '2026-03-16', 'March 16 – 22, 2026'],
    ['week', '2026-03-09', 'March 15, 2026'],
    ['day', '2026-04-01', 'April 1, 2026'],
  ] as const)('a %s that starts on %s', (group, key, label) => {
    expect(plain(formatTimeSegment(key, group, period, 'en'))).toBe(label)
  })
})
