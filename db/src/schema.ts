/**
 * Types of the tables, used by Kysely to check queries.
 *
 * They are written by hand and must follow the migrations. The schema is small, so
 * a code generator would cost more than it saves.
 */
import type { Generated } from 'kysely'

/** The list of stores. Readable before a store is selected, so it only has public facts. */
interface StoresTable {
  id: string
  name: string
  description: string
}

/** An order has one channel and one product category (ADR 0008). */
interface OrdersTable {
  store_id: string
  id: number
  channel: string
  category: string
}

/** Each attempt to pay an order. An order has several attempts, but at most one approved. */
interface PaymentsTable {
  store_id: string
  id: number
  order_id: number
  /** Calendar date in the store's time zone, as `YYYY-MM-DD`. */
  paid_on: string
  method: string
  status: 'approved' | 'declined'
  amount_cents: number
}

/** Money returned to the customer, in full or in part. */
interface RefundsTable {
  store_id: string
  id: number
  /** The approved payment being returned. Method, channel and category come from it. */
  payment_id: number
  refunded_on: string
  amount_cents: number
}

/** The version of the dataset that is loaded. Has one row at most. */
interface DatasetTable {
  version: string
}

/** One row for each question, written when it ends. */
export interface AuditTable {
  id: string
  asked_at: Generated<Date>
  store_id: string
  language: string
  question: string
  outcome: string
  /** Tool calls in the order they ran, as JSON text. */
  tool_calls: string
  model: string
  duration_ms: number
  input_tokens: number
  output_tokens: number
}

export interface Database {
  'shop.stores': StoresTable
  'shop.orders': OrdersTable
  'shop.payments': PaymentsTable
  'shop.refunds': RefundsTable
  'shop.dataset': DatasetTable
  'audit.questions': AuditTable
}
