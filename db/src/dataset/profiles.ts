/**
 * How each fictional store normally sells.
 *
 * The values are invented and only need to look plausible. What the assistant must be able
 * to find is in `events.ts`.
 */
import type {
  PaymentMethod,
  ProductCategory,
  SalesChannel,
  StoreId,
} from '@finance-copilot/contracts'

export interface StoreProfile {
  name: string
  description: string
  /** Seed of the random sequence. Different for each store, so that they do not look alike. */
  seed: number
  /** Orders in an average day of the first year. */
  dailyOrders: number
  channels: readonly (readonly [SalesChannel, number])[]
  methods: readonly (readonly [PaymentMethod, number])[]
  /** Weight of each category and its lowest and highest price, in cents. */
  categories: readonly {
    name: ProductCategory
    weight: number
    minCents: number
    maxCents: number
  }[]
}

export const PROFILES: Record<StoreId, StoreProfile> = {
  aurora: {
    name: 'Aurora Livros',
    description: 'Books, games and stationery',
    seed: 1,
    dailyOrders: 58,
    channels: [
      ['website', 55],
      ['mobile_app', 25],
      ['marketplace', 20],
    ],
    methods: [
      ['credit_card', 55],
      ['pix', 35],
      ['boleto', 10],
    ],
    categories: [
      { name: 'books', weight: 50, minCents: 2_500, maxCents: 18_000 },
      { name: 'games', weight: 20, minCents: 8_000, maxCents: 45_000 },
      { name: 'stationery', weight: 20, minCents: 1_200, maxCents: 9_000 },
      { name: 'music', weight: 10, minCents: 4_000, maxCents: 32_000 },
    ],
  },
  boreal: {
    name: 'Boreal Casa',
    description: 'Furniture, decoration and kitchen',
    seed: 2,
    dailyOrders: 44,
    channels: [
      ['website', 60],
      ['mobile_app', 15],
      ['marketplace', 25],
    ],
    methods: [
      ['credit_card', 70],
      ['pix', 22],
      ['boleto', 8],
    ],
    categories: [
      { name: 'furniture', weight: 25, minCents: 35_000, maxCents: 420_000 },
      { name: 'decoration', weight: 30, minCents: 4_000, maxCents: 60_000 },
      { name: 'kitchen', weight: 30, minCents: 3_500, maxCents: 90_000 },
      { name: 'lighting', weight: 15, minCents: 6_000, maxCents: 75_000 },
    ],
  },
  cedro: {
    name: 'Cedro Aventura',
    description: 'Camping, cycling and running gear',
    seed: 3,
    dailyOrders: 52,
    channels: [
      ['website', 50],
      ['mobile_app', 15],
      ['marketplace', 35],
    ],
    methods: [
      ['credit_card', 50],
      ['pix', 42],
      ['boleto', 8],
    ],
    categories: [
      { name: 'camping', weight: 30, minCents: 6_000, maxCents: 140_000 },
      { name: 'cycling', weight: 20, minCents: 9_000, maxCents: 260_000 },
      { name: 'running', weight: 35, minCents: 7_000, maxCents: 80_000 },
      { name: 'climbing', weight: 15, minCents: 5_000, maxCents: 110_000 },
    ],
  },
}

/** Share of payment attempts that are approved. Pix is paid at once, so it rarely fails. */
export const APPROVAL_RATE: Record<PaymentMethod, number> = {
  credit_card: 0.9,
  pix: 0.97,
  boleto: 0.72,
}

/** Share of approved payments that are returned later, in full or in part. */
export const REFUND_RATE = 0.04

/** Sales of each month compared with the average. November and December are the strongest. */
export const MONTH_FACTOR = [
  0.88, 0.85, 0.87, 0.95, 1.05, 1, 0.98, 1.02, 0.98, 1.05, 1.5, 1.32,
] as const

/** Sales of each day of the week compared with the average, starting on Sunday. */
export const WEEKDAY_FACTOR = [0.8, 1.15, 1.1, 1.05, 1.05, 1, 0.85] as const

/** Growth of the second year over the first. */
export const YEARLY_GROWTH = 1.12
