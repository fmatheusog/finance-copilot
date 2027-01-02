/**
 * The ways to group and filter a metric, with every accepted value.
 *
 * These lists are the source for the validation of what the model asks, for the texts on
 * screen and for the dataset generator.
 */
import type { StoreId } from './stores.ts'

export const PAYMENT_METHODS = ['credit_card', 'pix', 'boleto'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const SALES_CHANNELS = ['website', 'mobile_app', 'marketplace'] as const
export type SalesChannel = (typeof SALES_CHANNELS)[number]

/** Each store sells different things, so the categories depend on the store. */
export const PRODUCT_CATEGORIES = {
  aurora: ['books', 'games', 'stationery', 'music'],
  boreal: ['furniture', 'decoration', 'kitchen', 'lighting'],
  cedro: ['camping', 'cycling', 'running', 'climbing'],
} as const satisfies Record<StoreId, readonly string[]>
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[StoreId][number]
