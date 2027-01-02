/**
 * Small set of rows used by the tests, short enough to check by hand.
 *
 * The large dataset is not used here: a wrong sum among 100,000 orders looks as
 * plausible as the right one.
 */
import type { Kysely } from 'kysely'
import type { Database } from '../schema.ts'
import { selectStore } from '../select-store.ts'

type Channel = 'website' | 'mobile_app' | 'marketplace'
type Method = 'credit_card' | 'pix' | 'boleto'

/** One order with its payment attempts, written in the order they happened. */
interface FixtureOrder {
  channel: Channel
  category: string
  attempts: {
    on: string
    method: Method
    status: 'approved' | 'declined'
    cents: number
    refunds?: { on: string; cents: number }[]
  }[]
}

/**
 * Orders of each store. `aurora` has the values used to check the metrics. `boreal` has
 * the same order and payment numbers with very different amounts, so that a leak between
 * stores changes every total. `cedro` has no orders at all.
 */
export const FIXTURE: Record<string, { name: string; orders: FixtureOrder[] }> = {
  aurora: {
    name: 'Aurora',
    orders: [
      {
        channel: 'website',
        category: 'books',
        attempts: [
          { on: '2026-02-10', method: 'credit_card', status: 'declined', cents: 10_000 },
          { on: '2026-02-10', method: 'credit_card', status: 'approved', cents: 10_000 },
        ],
      },
      {
        channel: 'website',
        category: 'games',
        attempts: [
          {
            on: '2026-02-28',
            method: 'pix',
            status: 'approved',
            cents: 5_050,
            refunds: [{ on: '2026-03-01', cents: 2_050 }],
          },
        ],
      },
      {
        channel: 'mobile_app',
        category: 'books',
        attempts: [
          {
            on: '2026-03-01',
            method: 'pix',
            status: 'approved',
            cents: 3_000,
            refunds: [
              { on: '2026-03-15', cents: 1_000 },
              { on: '2026-03-31', cents: 500 },
            ],
          },
        ],
      },
      {
        channel: 'marketplace',
        category: 'games',
        attempts: [
          { on: '2026-03-10', method: 'credit_card', status: 'declined', cents: 7_000 },
          { on: '2026-03-11', method: 'boleto', status: 'approved', cents: 7_001 },
        ],
      },
      {
        channel: 'website',
        category: 'books',
        attempts: [{ on: '2026-03-31', method: 'credit_card', status: 'declined', cents: 4_000 }],
      },
    ],
  },
  boreal: {
    name: 'Boreal',
    orders: [
      {
        channel: 'website',
        category: 'furniture',
        attempts: [
          {
            on: '2026-03-01',
            method: 'pix',
            status: 'approved',
            cents: 90_000_000,
            refunds: [{ on: '2026-03-02', cents: 40_000_000 }],
          },
        ],
      },
    ],
  },
  cedro: { name: 'Cedro', orders: [] },
}

/**
 * Inserts the fixture as the owner. Each store has its own transaction, because the
 * isolation policy also applies to the owner when it writes.
 */
export async function loadFixture(owner: Kysely<Database>): Promise<void> {
  await owner
    .insertInto('shop.stores')
    .values(Object.entries(FIXTURE).map(([id, { name }]) => ({ id, name, description: name })))
    .execute()

  for (const [storeId, { orders }] of Object.entries(FIXTURE)) {
    await owner.transaction().execute(async (transaction) => {
      await selectStore(transaction, storeId)
      let paymentId = 0
      let refundId = 0
      for (const [index, order] of orders.entries()) {
        const orderId = index + 1
        await transaction
          .insertInto('shop.orders')
          .values({
            store_id: storeId,
            id: orderId,
            channel: order.channel,
            category: order.category,
          })
          .execute()
        for (const attempt of order.attempts) {
          paymentId += 1
          await transaction
            .insertInto('shop.payments')
            .values({
              store_id: storeId,
              id: paymentId,
              order_id: orderId,
              paid_on: attempt.on,
              method: attempt.method,
              status: attempt.status,
              amount_cents: attempt.cents,
            })
            .execute()
          for (const refund of attempt.refunds ?? []) {
            refundId += 1
            await transaction
              .insertInto('shop.refunds')
              .values({
                store_id: storeId,
                id: refundId,
                payment_id: paymentId,
                refunded_on: refund.on,
                amount_cents: refund.cents,
              })
              .execute()
          }
        }
      }
    })
  }
}
