/**
 * Generates the fictional dataset.
 *
 * It is a pure function: no clock, no database and no `Math.random`. The same code always
 * gives the same rows, on any machine, and the tests can check them without PostgreSQL.
 */
import { createHash } from 'node:crypto'
import {
  DATASET_START,
  type PaymentMethod,
  STORE_IDS,
  type StoreId,
  TODAY,
} from '@finance-copilot/contracts'
import { type Effect, EVENTS, type PlantedEvent } from './events.ts'
import {
  APPROVAL_RATE,
  MONTH_FACTOR,
  PROFILES,
  REFUND_RATE,
  type StoreProfile,
  WEEKDAY_FACTOR,
  YEARLY_GROWTH,
} from './profiles.ts'
import { createRandom, type Random } from './random.ts'

export interface OrderRow {
  id: number
  channel: string
  category: string
}

export interface PaymentRow {
  id: number
  orderId: number
  paidOn: string
  method: PaymentMethod
  status: 'approved' | 'declined'
  cents: number
}

export interface RefundRow {
  id: number
  paymentId: number
  refundedOn: string
  cents: number
}

export interface StoreRows {
  id: StoreId
  name: string
  description: string
  orders: OrderRow[]
  payments: PaymentRow[]
  refunds: RefundRow[]
}

export interface Dataset {
  /** Hash of all rows. It changes when any value changes, without anyone remembering to. */
  version: string
  stores: StoreRows[]
}

/** Customers who try again after a declined payment, and how many times at most. */
const RETRY_CHANCE = 0.35
const MAX_ATTEMPTS = 3

/** Refunds are in full more often than in part, and happen within a month. */
const FULL_REFUND_CHANCE = 0.7
const MAX_REFUND_DELAY_DAYS = 30

export function generateDataset(): Dataset {
  const stores = STORE_IDS.map((id) => generateStore(id))
  const version = createHash('sha256').update(JSON.stringify(stores)).digest('hex').slice(0, 12)
  return { version, stores }
}

function generateStore(storeId: StoreId): StoreRows {
  const profile = PROFILES[storeId]
  const random = createRandom(profile.seed)
  const rows: StoreRows = {
    id: storeId,
    name: profile.name,
    description: profile.description,
    orders: [],
    payments: [],
    refunds: [],
  }
  const events: readonly PlantedEvent[] = EVENTS.filter((event) => event.store === storeId)

  for (let day = DATASET_START; day <= TODAY; day = addDays(day, 1)) {
    const effects = events
      .filter((event) => event.from <= day && day <= event.to)
      .map((event) => event.effect)
    const orders = ordersOfDay(day, profile, random) * channelGrowth(profile, effects)
    for (let count = Math.round(orders); count > 0; count--) {
      addOrder(rows, profile, day, effects, random)
    }
  }
  return rows
}

/** Orders expected in a day: the average, adjusted by season, weekday, growth and chance. */
function ordersOfDay(day: string, profile: StoreProfile, random: Random): number {
  const date = new Date(`${day}T00:00:00Z`)
  const month = MONTH_FACTOR[date.getUTCMonth()] ?? 1
  const weekday = WEEKDAY_FACTOR[date.getUTCDay()] ?? 1
  const growth = date.getUTCFullYear() > 2025 ? YEARLY_GROWTH : 1
  const noise = 0.85 + random.next() * 0.3
  return profile.dailyOrders * month * weekday * growth * noise
}

/**
 * How much the total grows when an event makes one channel sell more.
 *
 * Without it, the other channels would sell less to make room, and the growth of one
 * channel would look like customers moving between them.
 */
function channelGrowth(profile: StoreProfile, effects: readonly Effect[]): number {
  let normal = 0
  let changed = 0
  for (const [name, weight] of profile.channels) {
    normal += weight
    changed += weight * channelFactor(effects, name)
  }
  return changed / normal
}

/** Adds one order with its payment attempts and, sometimes, a refund. */
function addOrder(
  rows: StoreRows,
  profile: StoreProfile,
  day: string,
  effects: readonly Effect[],
  random: Random,
): void {
  const channel = random.pick(
    profile.channels.map(([name, weight]) => [name, weight * channelFactor(effects, name)]),
  )
  const category = random.pick(profile.categories.map((item) => [item, item.weight]))
  const method = random.pick(profile.methods)

  // Multiplying two random numbers makes low prices more common than high ones, as in a
  // real store.
  const range = category.maxCents - category.minCents
  const price = category.minCents + range * random.next() * random.next()
  const cents = Math.round(price * priceFactor(effects, category.name))

  const order = { id: rows.orders.length + 1, channel, category: category.name }
  rows.orders.push(order)

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const approved = random.chance(approvalRate(effects, method))
    const payment: PaymentRow = {
      id: rows.payments.length + 1,
      orderId: order.id,
      paidOn: day,
      method,
      status: approved ? 'approved' : 'declined',
      cents,
    }
    rows.payments.push(payment)
    if (approved) {
      if (random.chance(refundRate(effects, category.name))) addRefund(rows, payment, random)
      return
    }
    if (!random.chance(RETRY_CHANCE)) return
  }
}

function addRefund(rows: StoreRows, payment: PaymentRow, random: Random): void {
  const refundedOn = addDays(payment.paidOn, random.integer(1, MAX_REFUND_DELAY_DAYS))
  const share = random.chance(FULL_REFUND_CHANCE) ? 1 : 0.2 + random.next() * 0.6
  // A refund after the last day has not happened yet.
  if (refundedOn > TODAY) return
  rows.refunds.push({
    id: rows.refunds.length + 1,
    paymentId: payment.id,
    refundedOn,
    cents: Math.round(payment.cents * share),
  })
}

// The functions below return the normal value, unless an event of the day changes it.

function approvalRate(effects: readonly Effect[], method: PaymentMethod): number {
  const effect = effects.find((e) => e.kind === 'approval_rate' && e.method === method)
  return effect?.kind === 'approval_rate' ? effect.rate : APPROVAL_RATE[method]
}

function refundRate(effects: readonly Effect[], category: string): number {
  const effect = effects.find((e) => e.kind === 'refund_rate' && e.category === category)
  return effect?.kind === 'refund_rate' ? effect.rate : REFUND_RATE
}

function channelFactor(effects: readonly Effect[], channel: string): number {
  const effect = effects.find((e) => e.kind === 'channel_orders' && e.channel === channel)
  return effect?.kind === 'channel_orders' ? effect.factor : 1
}

function priceFactor(effects: readonly Effect[], category: string): number {
  const effect = effects.find((e) => e.kind === 'price' && e.category === category)
  return effect?.kind === 'price' ? effect.factor : 1
}

/** Adds days to a calendar date. Uses UTC, where every day has 24 hours. */
function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
