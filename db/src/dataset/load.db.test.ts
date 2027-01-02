/**
 * Replacing the dataset deletes every row first. These tests protect the two risky moments:
 * mixing old and new rows, and failing in the middle.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { connect } from '../connection.ts'
import { selectStore } from '../select-store.ts'
import { resetDatabase, testDatabaseUrl } from '../testing/index.ts'
import type { Dataset } from './generate.ts'
import { loadDataset } from './load.ts'

const owner = connect(testDatabaseUrl('owner', 'copilot_load_test'))
beforeAll(() => resetDatabase(owner))
afterAll(() => owner.destroy())

/** A dataset with one store, where each amount becomes an order with one payment. */
function datasetOf(version: string, amounts: number[]): Dataset {
  return {
    version,
    stores: [
      {
        id: 'aurora',
        name: 'Aurora',
        description: 'Test',
        orders: amounts.map((_, i) => ({ id: i + 1, channel: 'website', category: 'books' })),
        payments: amounts.map((cents, i) => ({
          id: i + 1,
          orderId: i + 1,
          paidOn: '2026-03-01',
          method: 'pix',
          status: 'approved',
          cents,
        })),
        refunds: [],
      },
    ],
  }
}

/** Amounts that are in the database now. */
const loadedAmounts = () =>
  owner.transaction().execute(async (transaction) => {
    await selectStore(transaction, 'aurora')
    const rows = await transaction
      .selectFrom('shop.payments')
      .select('amount_cents')
      .orderBy('id')
      .execute()
    return rows.map((row) => row.amount_cents)
  })

describe('loadDataset', () => {
  it('loads once, replaces a different version and survives a failure', async () => {
    expect(await loadDataset(owner, datasetOf('v1', [100, 200, 300]))).toBe(true)
    expect(await loadDataset(owner, datasetOf('v1', [100, 200, 300]))).toBe(false)
    expect(await loadedAmounts()).toEqual([100, 200, 300])

    expect(await loadDataset(owner, datasetOf('v2', [50]))).toBe(true)
    expect(await loadedAmounts()).toEqual([50])

    // The database refuses an amount of zero, after the old rows were already deleted.
    await expect(loadDataset(owner, datasetOf('v3', [70, 0]))).rejects.toThrow('amount_cents')
    expect(await loadedAmounts()).toEqual([50])
    // The version also went back, so the next start tries again.
    expect(await loadDataset(owner, datasetOf('v2', [50]))).toBe(false)
  })
})
