import { type Kysely, sql } from 'kysely'

/**
 * Tables with the data of the stores.
 *
 * The store identifier is the first column of every key. Two stores can have an order
 * with the same number, and a payment can only point to an order of its own store.
 * This matters because PostgreSQL checks keys without applying isolation policies.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE SCHEMA shop`.execute(db)

  await sql`
    CREATE TABLE shop.stores (
      id text PRIMARY KEY,
      name text NOT NULL,
      description text NOT NULL
    )`.execute(db)

  await sql`
    CREATE TABLE shop.orders (
      store_id text NOT NULL REFERENCES shop.stores,
      id integer NOT NULL,
      channel text NOT NULL CHECK (channel IN ('website', 'mobile_app', 'marketplace')),
      category text NOT NULL,
      PRIMARY KEY (store_id, id)
    )`.execute(db)

  // Money is an integer number of cents, and dates have no time (ADR 0008).
  await sql`
    CREATE TABLE shop.payments (
      store_id text NOT NULL,
      id integer NOT NULL,
      order_id integer NOT NULL,
      paid_on date NOT NULL,
      method text NOT NULL CHECK (method IN ('credit_card', 'pix', 'boleto')),
      status text NOT NULL CHECK (status IN ('approved', 'declined')),
      amount_cents integer NOT NULL CHECK (amount_cents > 0),
      PRIMARY KEY (store_id, id),
      FOREIGN KEY (store_id, order_id) REFERENCES shop.orders (store_id, id)
    )`.execute(db)

  // An order cannot be paid twice. Average order value depends on this rule.
  await sql`
    CREATE UNIQUE INDEX payments_one_approved_per_order
      ON shop.payments (store_id, order_id) WHERE status = 'approved'`.execute(db)

  await sql`
    CREATE TABLE shop.refunds (
      store_id text NOT NULL,
      id integer NOT NULL,
      payment_id integer NOT NULL,
      refunded_on date NOT NULL,
      amount_cents integer NOT NULL CHECK (amount_cents > 0),
      PRIMARY KEY (store_id, id),
      FOREIGN KEY (store_id, payment_id) REFERENCES shop.payments (store_id, id)
    )`.execute(db)

  // Every query filters by store and period, in this order.
  await sql`CREATE INDEX payments_by_date ON shop.payments (store_id, paid_on)`.execute(db)
  await sql`CREATE INDEX refunds_by_date ON shop.refunds (store_id, refunded_on)`.execute(db)
}
