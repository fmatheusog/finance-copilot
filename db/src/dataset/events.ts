/**
 * Events planted in the dataset for the assistant to find.
 *
 * They give comparison questions a known answer: if March has fewer approved cards, the
 * right answer to "what drove the drop in March?" is the credit card. The generator applies
 * the effects, a test confirms that each one is visible in the data, and the evaluation
 * uses the same list.
 */
import type {
  PaymentMethod,
  ProductCategory,
  SalesChannel,
  StoreId,
} from '@finance-copilot/contracts'

/** What changes while the event lasts. Each value replaces or multiplies the normal one. */
export type Effect =
  | { kind: 'approval_rate'; method: PaymentMethod; rate: number }
  | { kind: 'refund_rate'; category: ProductCategory; rate: number }
  | { kind: 'channel_orders'; channel: SalesChannel; factor: number }
  | { kind: 'price'; category: ProductCategory; factor: number }

export interface PlantedEvent {
  id: string
  store: StoreId
  description: string
  /** First and last day, both included. */
  from: string
  to: string
  effect: Effect
}

export const EVENTS = [
  {
    id: 'card-approvals-drop',
    store: 'aurora',
    description: 'Credit card approvals fall in March 2026, and revenue falls with them',
    from: '2026-03-01',
    to: '2026-03-31',
    effect: { kind: 'approval_rate', method: 'credit_card', rate: 0.3 },
  },
  {
    id: 'furniture-refunds',
    store: 'boreal',
    description: 'Much of the furniture sold in August 2026 is returned',
    from: '2026-08-01',
    to: '2026-08-31',
    effect: { kind: 'refund_rate', category: 'furniture', rate: 0.3 },
  },
  {
    id: 'app-growth',
    store: 'cedro',
    description: 'The mobile app brings many more orders from June 2026 until the end',
    from: '2026-06-01',
    to: '2026-12-31',
    effect: { kind: 'channel_orders', channel: 'mobile_app', factor: 3.5 },
  },
  {
    id: 'cycling-prices',
    store: 'cedro',
    description: 'Cycling orders become more expensive from October 2026, with a new product line',
    from: '2026-10-01',
    to: '2026-12-31',
    effect: { kind: 'price', category: 'cycling', factor: 1.9 },
  },
] as const satisfies readonly PlantedEvent[]
