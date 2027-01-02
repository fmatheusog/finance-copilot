import { describe, expect, it } from 'vitest'
import { isStoreId, STORE_IDS } from './stores.ts'

// The store decides which data a request can read, so anything that is not
// exactly one of the known identifiers has to be refused.
describe('isStoreId', () => {
  it.each(STORE_IDS)('accepts %s', (id) => {
    expect(isStoreId(id)).toBe(true)
  })

  it.each(['', 'AURORA', 'aurora ', "aurora' or '1'='1", 1, null, undefined, ['aurora']])(
    'refuses %j',
    (value) => {
      expect(isStoreId(value)).toBe(false)
    },
  )
})
