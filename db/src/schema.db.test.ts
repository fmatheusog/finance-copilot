/** Rules that the database enforces by itself, and the values that the driver returns. */
import { sql } from 'kysely'
import { afterAll, describe, expect, it } from 'vitest'
import { connect } from './connection.ts'
import { selectStore } from './select-store.ts'
import { testDatabaseUrl } from './testing/index.ts'

const owner = connect(testDatabaseUrl('owner'))
afterAll(() => owner.destroy())

const payment = {
  paid_on: '2026-03-01',
  method: 'pix',
  status: 'approved',
  amount_cents: 1,
} as const

describe('store tables', () => {
  // Keys are checked without isolation policies, so the store has to be part of them.
  it('refuse a payment for an order that only exists in another store', async () => {
    const write = owner.transaction().execute(async (transaction) => {
      await selectStore(transaction, 'boreal')
      // Order 2 exists in aurora, and not in boreal.
      await transaction
        .insertInto('shop.payments')
        .values({ ...payment, store_id: 'boreal', id: 999, order_id: 2 })
        .execute()
    })
    await expect(write).rejects.toThrow('foreign key')
  })

  // Otherwise revenue would count the same order twice.
  it('refuse a second approved payment for the same order', async () => {
    const write = owner.transaction().execute(async (transaction) => {
      await selectStore(transaction, 'boreal')
      await transaction
        .insertInto('shop.payments')
        .values({ ...payment, store_id: 'boreal', id: 999, order_id: 1 })
        .execute()
    })
    await expect(write).rejects.toThrow('payments_one_approved_per_order')
  })
})

describe('values returned by the driver', () => {
  // As a Date, the day could change with the time zone of the machine.
  it('keeps calendar dates as text', async () => {
    const { rows } = await sql`SELECT date '2026-03-01' AS day`.execute(owner)
    expect(rows).toEqual([{ day: '2026-03-01' }])
  })

  it('returns sums as numbers, and fails instead of losing precision', async () => {
    const { rows } = await sql`SELECT 9007199254740991::bigint AS cents`.execute(owner)
    expect(rows).toEqual([{ cents: Number.MAX_SAFE_INTEGER }])
    await expect(sql`SELECT 9007199254740993::bigint AS cents`.execute(owner)).rejects.toThrow(
      'too large',
    )
  })
})
